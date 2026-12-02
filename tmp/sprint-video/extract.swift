import Foundation
import AVFoundation
import AppKit
let asset=AVURLAsset(url:URL(fileURLWithPath:"/Users/yordanos/Desktop/Yordanos sprint1.mp4"))
let duration=CMTimeGetSeconds(asset.duration)
print("DURATION \(duration)")
for track in asset.tracks {print("TRACK \(track.mediaType.rawValue)")}
let generator=AVAssetImageGenerator(asset:asset)
generator.appliesPreferredTrackTransform=true
generator.maximumSize=CGSize(width:1600,height:1000)
for sec in stride(from:0.0,to:duration,by:5.0){
 do {
 let cg=try generator.copyCGImage(at:CMTime(seconds:sec,preferredTimescale:600),actualTime:nil)
 let rep=NSBitmapImageRep(cgImage:cg)
 let data=rep.representation(using:.jpeg,properties:[.compressionFactor:0.85])!
 try data.write(to:URL(fileURLWithPath:String(format:"/Users/yordanos/drone-capstone/tmp/sprint-video/frame-%03d.jpg",Int(sec))))
 } catch {print(error)}
}
