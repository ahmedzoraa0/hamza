// Shared by the Windows bridge and the Windows media regression fixtures.
use std::path::Path;
use std::process::{Command,Stdio};
use std::os::windows::process::CommandExt;

fn tool(exe:&Path)->Command {
    let mut cmd=Command::new(exe);
    cmd.creation_flags(0x08000000).stdin(Stdio::null()).args(["-v","error","-protocol_whitelist","file"]);
    cmd
}

pub fn prepare(bin:&Path, input:&Path, output:&Path, mode:&str)->Result<(),String>{
    let ffmpeg=bin.join("ffmpeg.exe");
    let probe=bin.join("ffprobe.exe");
    let video=mode!="audio";
    // Never treat a poster embedded in an audio file as a moving picture.
    let stream=|selector:&str|->Result<String,String>{
        let res=tool(&probe).args(["-select_streams",selector,"-show_entries","stream=codec_name,pix_fmt","-of","csv=p=0"])
            .arg(input).output().map_err(|e| e.to_string())?;
        if !res.status.success(){return Err("Could not inspect this media file".into())}
        Ok(String::from_utf8_lossy(&res.stdout).trim().to_string())
    };
    let codec=if video { stream("V:0")? } else { String::new() };
    if video && codec.is_empty(){return Err("NO_VIDEO".into())}
    let audio=stream("a:0")?;
    if mode=="sound" && audio.is_empty(){return Err("NO_AUDIO".into())}
    let copy_video=mode!="encode" && codec.starts_with("h264,yuv420p") && !codec.contains("10");
    let copy_audio=video && mode!="sound" && mode!="encode" && audio=="aac";
    let run=|copy_v:bool,copy_a:bool|->Result<bool,String>{
        let mut cmd=tool(&ffmpeg);
        cmd.args(["-nostdin","-n","-i"]).arg(input);
        if video {
            cmd.args(["-map","0:V:0"]);
            if copy_v {cmd.args(["-c:v","copy"]);}
            else {cmd.args(["-c:v","libx264","-preset","veryfast","-crf","20","-vf","pad=ceil(iw/2)*2:ceil(ih/2)*2","-pix_fmt","yuv420p"]);}
        }
        cmd.args(["-map","0:a:0?","-sn","-dn"]);
        if copy_a {cmd.args(["-c:a","copy"]);}
        else {cmd.args(["-c:a","aac","-ac","2","-b:a","192k"]);}
        let status=cmd.args(["-movflags","+faststart"]).arg(output).status().map_err(|e|e.to_string())?;
        if !status.success(){let _=std::fs::remove_file(output);}
        Ok(status.success())
    };
    if run(copy_video,copy_audio)? || ((copy_video||copy_audio) && run(false,false)?) {Ok(())}
    else {Err("Cannot prepare compatible playback".into())}
}
