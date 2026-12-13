import Foundation
import Vision
import CoreImage
import CoreGraphics
import AppKit
// usage: lift in.jpg out.png x y w h   (crop box in pixels, top-left origin)
let a = CommandLine.arguments
let src = CIImage(contentsOf: URL(fileURLWithPath: a[1]))!
let H = src.extent.height
let x = Double(a[3])!, y = Double(a[4])!, w = Double(a[5])!, h = Double(a[6])!
let crop = src.cropped(to: CGRect(x: x, y: H - y - h, width: w, height: h)).transformed(by: CGAffineTransform(translationX: -x, y: -(H - y - h)))
let ctx = CIContext()
let cg = ctx.createCGImage(crop, from: crop.extent)!
let req = VNGenerateForegroundInstanceMaskRequest()
let hnd = VNImageRequestHandler(cgImage: cg)
try hnd.perform([req])
guard let r = req.results?.first else { print("none"); exit(1) }
let pb = try r.generateMaskedImage(ofInstances: r.allInstances, from: hnd, croppedToInstancesExtent: false)
let out = CIImage(cvPixelBuffer: pb)
try ctx.writePNGRepresentation(of: out, to: URL(fileURLWithPath: a[2]), format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB as CFString)!)
print("ok", r.allInstances.count)
