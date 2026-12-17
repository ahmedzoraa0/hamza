// Shared by the Windows bridge and its standalone regression fixtures.
use std::os::windows::process::CommandExt;
use std::path::Path;
use std::process::{Command, Stdio};
use std::time::Duration;

fn tool(exe: &Path) -> Command {
    let mut cmd = Command::new(exe);
    cmd.creation_flags(0x08000000).stdin(Stdio::null()).args([
        "-v",
        "error",
        "-protocol_whitelist",
        "file",
    ]);
    cmd
}
pub fn prepare(bin: &Path, input: &Path, output: &Path, mode: &str) -> Result<(), String> {
    convert(bin, input, output, mode, None, None, false, || false)
}
pub fn convert(
    bin: &Path,
    input: &Path,
    output: &Path,
    mode: &str,
    audio: Option<u32>,
    video: Option<u32>,
    stream: bool,
    cancel: impl Fn() -> bool,
) -> Result<(), String> {
    let probe = bin.join("ffprobe.exe");
    let visual = mode != "audio";
    let video_id = video
        .map(|id| id.to_string())
        .unwrap_or_else(|| "V:0".into());
    let inspect = |selector: &str| -> Result<String, String> {
        if cancel() {
            return Err("Cancelled".into());
        }
        let res = tool(&probe)
            .args([
                "-select_streams",
                selector,
                "-show_entries",
                "stream=codec_name,pix_fmt",
                "-of",
                "csv=p=0",
            ])
            .arg(input)
            .output()
            .map_err(|e| e.to_string())?;
        if !res.status.success() {
            return Err("Could not inspect this media file".into());
        }
        Ok(String::from_utf8_lossy(&res.stdout).trim().to_string())
    };
    let codec = if visual {
        inspect(&video_id)?
    } else {
        String::new()
    };
    if visual && codec.is_empty() {
        return Err("NO_VIDEO".into());
    }
    let sounds = inspect("a")?;
    if mode == "sound" && sounds.is_empty() {
        return Err("NO_AUDIO".into());
    }
    let copy_v =
        !stream && mode != "encode" && codec.starts_with("h264,yuv420p") && !codec.contains("10");
    let copy_a = visual && !stream && mode == "convert" && sounds.lines().all(|c| c == "aac");
    let run = |cv: bool, ca: bool| -> Result<bool, String> {
        if cancel() {
            return Err("Cancelled".into());
        }
        let mut cmd = tool(&bin.join("ffmpeg.exe"));
        cmd.args(["-nostdin", "-n", "-i"]).arg(input);
        if visual {
            cmd.arg("-map").arg(format!("0:{video_id}"));
            if cv {
                cmd.args(["-c:v", "copy"]);
            } else {
                cmd.args([
                    "-c:v",
                    "libx264",
                    "-preset",
                    "veryfast",
                    "-crf",
                    "20",
                    "-vf",
                    "pad=ceil(iw/2)*2:ceil(ih/2)*2",
                    "-pix_fmt",
                    "yuv420p",
                ]);
                if stream {
                    cmd.args(["-g", "48", "-profile:v", "main"]);
                }
            }
        }
        if let Some(id) = audio {
            cmd.arg("-map").arg(format!("0:{id}"));
        } else if stream {
            cmd.args(["-map", "0:a:0?"]);
        } else {
            cmd.args(["-map", "0:a?"]);
        }
        // Text subtitles remain selectable directly from the source via player_subtitles.
        cmd.args(["-sn", "-dn"]);
        if ca {
            cmd.args(["-c:a", "copy"]);
        } else {
            cmd.args(["-c:a", "aac", "-ac", "2", "-b:a", "192k"]);
        }
        if stream {
            cmd.args([
                "-movflags",
                "+frag_keyframe+empty_moov+default_base_moof",
                "-frag_duration",
                "1500000",
                "-flush_packets",
                "1",
            ]);
        } else {
            cmd.args(["-movflags", "+faststart"]);
        }
        let mut child = cmd.arg(output).spawn().map_err(|e| e.to_string())?;
        loop {
            if cancel() {
                let _ = child.kill();
                let _ = child.wait();
                let _ = std::fs::remove_file(output);
                return Err("Cancelled".into());
            }
            match child.try_wait() {
                Ok(Some(status)) => {
                    if !status.success() {
                        let _ = std::fs::remove_file(output);
                    }
                    return Ok(status.success());
                }
                Ok(None) => std::thread::sleep(Duration::from_millis(80)),
                Err(e) => {
                    let _ = child.kill();
                    let _ = child.wait();
                    let _ = std::fs::remove_file(output);
                    return Err(e.to_string());
                }
            }
        }
    };
    if run(copy_v, copy_a)? || ((copy_v || copy_a) && run(false, false)?) {
        Ok(())
    } else {
        Err("Cannot prepare compatible playback".into())
    }
}
