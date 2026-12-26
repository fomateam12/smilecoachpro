import { Capacitor, registerPlugin } from "@capacitor/core";
import { Share } from "@capacitor/share";

if (Capacitor.isNativePlatform()) {
  const library = registerPlugin("PortraitLibrary");
  const prefix = "data:image/jpeg;base64,";
  window.smileCoachNative = Object.freeze({
    async save(data) {
      if (!data.startsWith(prefix)) throw new Error("A JPEG is required");
      await library.save({ jpeg: data.slice(prefix.length) });
    },
    share: (options) => Share.share(options),
  });
}
