// A limited WebView can hide non-default outputs. This path is only invoked
// by the separate discovery button, never by refresh, devicechange or startup.
export async function discoverOutputs(devices, confirmAccess) {
  if (!await confirmAccess()) return null;
  const stream = await devices.getUserMedia({ audio: true, video: false });
  try {
    // Some WebViews mask labels again as soon as the last input track stops.
    return (await devices.enumerateDevices()).filter(device => device.kind === 'audiooutput');
  } finally {
    for (const track of stream.getTracks()) track.stop();
  }
}
