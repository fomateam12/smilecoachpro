import Capacitor
import Photos
import UIKit

final class StudioViewController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(PortraitLibraryPlugin())
    }
}

@objc(PortraitLibraryPlugin)
public final class PortraitLibraryPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "PortraitLibraryPlugin"
    public let jsName = "PortraitLibrary"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise)
    ]

    @objc func save(_ call: CAPPluginCall) {
        guard let encoded = call.getString("jpeg"), encoded.utf8.count <= 16_777_216,
              let data = Data(base64Encoded: encoded),
              data.starts(with: [0xff, 0xd8, 0xff]),
              let image = UIImage(data: data),
              max(image.size.width, image.size.height) <= 1600 else {
            call.reject("Invalid photo")
            return
        }
        PHPhotoLibrary.requestAuthorization(for: .addOnly) { permission in
            guard permission == .authorized || permission == .limited else {
                call.reject("Photos permission denied")
                return
            }
            PHPhotoLibrary.shared().performChanges({
                PHAssetCreationRequest.forAsset().addResource(with: .photo, data: data, options: nil)
            }, completionHandler: { saved, _ in
                if saved {
                    call.resolve()
                } else {
                    call.reject("Could not save the photo")
                }
            })
        }
    }
}
