import Foundation
import AVFoundation
import AppKit
let asset = AVURLAsset(url: URL(fileURLWithPath: "/Users/yordanos/Desktop/Yordanos Sprint2.mp4"))
let duration = CMTimeGetSeconds(asset.duration)
print("Duration \(duration)")
let gen = AVAssetImageGenerator(asset: asset)
gen.appliesPreferredTrackTransform = true
gen.requestedTimeToleranceBefore = .zero
gen.requestedTimeToleranceAfter = .zero
let step = Double(CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "10")!
let start = Double(CommandLine.arguments.count > 2 ? CommandLine.arguments[2] : "0")!
let end = min(duration, Double(CommandLine.arguments.count > 3 ? CommandLine.arguments[3] : "9999")!)
let times = Array(stride(from: start, to: end, by: step))
let width = 480, height = 295
let sheet = NSImage(size: NSSize(width: width*3,height: height*((times.count+2)/3)))
sheet.lockFocus()
NSColor.white.setFill(); NSRect(origin:.zero,size:sheet.size).fill()
for (i,t) in times.enumerated() {
 do { let cg = try gen.copyCGImage(at:CMTime(seconds:t,preferredTimescale:600),actualTime:nil) {
 let x = (i%3)*width, y = Int(sheet.size.height)-(i/3+1)*height
 NSImage(cgImage:cg,size:.zero).draw(in:NSRect(x:x,y:y+25,width:width,height:height-25))
 (String(format:"%d:%02d",Int(t)/60,Int(t)%60) as NSString).draw(at:NSPoint(x:x+10,y:y+3),withAttributes:[.font:NSFont.systemFont(ofSize:18),.foregroundColor:NSColor.black])
 } catch { print(error) }
}
sheet.unlockFocus()
let rep = NSBitmapImageRep(data:sheet.tiffRepresentation!)!
try rep.representation(using:.jpeg,properties:[.compressionFactor:0.85])!.write(to:URL(fileURLWithPath:"/Users/yordanos/drone-capstone/tmp/video-sheet.jpg"))
