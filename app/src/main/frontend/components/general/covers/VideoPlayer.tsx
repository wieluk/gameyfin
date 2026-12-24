import type {ComponentProps} from "react";
import ReactPlayerModule from "react-player";
import {PlayIcon} from "@phosphor-icons/react";

// Depending on the bundler interop the default import may be the module namespace.
const ReactPlayer = ((ReactPlayerModule as any).default ?? ReactPlayerModule) as typeof ReactPlayerModule;

export function canPlayVideo(url: string) {
    try {
        return ["http:", "https:"].includes(new URL(url).protocol) && !!ReactPlayer.canPlay?.(url);
    } catch {
        return false;
    }
}

/** Mux's own player reports viewing data to Mux. The plain HLS stream of the same video does not. */
function withoutMuxPlayer(url: string) {
    return url.replace(/^(https?:\/\/stream\.mux\.com\/\w+)(?:\/[^?]*)?(\?.*)?$/, "$1.m3u8$2");
}

export default function VideoPlayer(props: ComponentProps<typeof ReactPlayer>) {
    return <div className="size-full bg-black text-white">
        <ReactPlayer width="100%" height="100%" light controls
                     playIcon={<PlayIcon weight="fill" size={48}/>}
                     config={{
                         youtube: {
                             // Apply the policy to the iframe, not the ReactPlayer wrapper.
                             referrerpolicy: "strict-origin-when-cross-origin",
                             origin: window.location.origin
                         }
                     }}
                     {...props}
                     src={props.src && withoutMuxPlayer(props.src)}
                     // The default asks noembed.com for a thumbnail before anything is played.
                     oEmbedUrl=""/>
    </div>;
}
