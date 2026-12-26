import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const read = (file) => fs.readFileSync(file, "utf8");
const config = JSON.parse(read("capacitor.config.json"));
test("The iOS and Android targets ship the same locally bundled studio", () => {
  assert.equal(config.appName, "SmileCoachPro");
  assert.equal(config.server.url, undefined);
  const manifest = read("www/index.html");
  assert.match(manifest, /lang="en"/);
  assert.match(manifest, /src=".\/studio.js"/);
  const js = read("www/studio.js");
  for (const item of [
    "PortraitLibrary",
    "https://www.smilecoachpro.com/",
    "Try Best of 3",
    "Save photo",
  ])
    assert.ok(js.includes(item), item);
  for (const asset of [
    "assets/vision/vision_wasm_internal.wasm",
    "assets/vision/vision_wasm_nosimd_internal.wasm",
    "assets/logo.svg",
    "assets/portrait-0.webp",
    "assets/portrait-3.webp",
  ]) {
    assert.ok(fs.existsSync(path.join("www", asset)));
  }
  const android = read("android/app/build.gradle");
  assert.ok(android.includes('applicationId "' + config.appId + '"'));
  assert.ok(
    read("ios/App/App.xcodeproj/project.pbxproj").includes(
      "PRODUCT_BUNDLE_IDENTIFIER = " + config.appId + ";",
    ),
  );
});
test("The iPhone scene keeps the native photo bridge after launch", () => {
  const scene = read("ios/App/App/SceneDelegate.swift");
  assert.match(scene, /rootViewController is StudioViewController/);
  assert.match(scene, /rootViewController = StudioViewController\(\)/);
  assert.doesNotMatch(scene, /rootViewController = CAPBridgeViewController/);
  assert.match(
    read("ios/App/App/PortraitLibrary.swift"),
    /registerPluginInstance\(PortraitLibraryPlugin\(\)\)/,
  );
});
test("Front camera is optional and saving does not require broad media access", () => {
  const manifest = read("android/app/src/main/AndroidManifest.xml");
  assert.match(manifest, /android.permission.CAMERA/);
  assert.doesNotMatch(manifest, /READ_MEDIA|STORAGE|RECORD_AUDIO/);
  assert.match(manifest, /camera.front" android:required="false"/);
  assert.match(read("android/variables.gradle"), /targetSdkVersion = 36/);
  const info = read("ios/App/App/Info.plist");
  assert.match(info, /NSCameraUsageDescription/);
  assert.match(info, /NSPhotoLibraryAddUsageDescription/);
  assert.doesNotMatch(info, /NSMicrophoneUsageDescription/);
  assert.match(read("ios/App/App/PortraitLibrary.swift"), /for: .addOnly/);
  assert.match(
    read("ios/App/App/Base.lproj/Main.storyboard"),
    /customClass="StudioViewController"/,
  );
});
