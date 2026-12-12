/* eslint-disable no-unused-vars */
import { I18n } from "../../../i18n/index.js";

const T = (key, fallback, params = {}) => I18n.t(key, params, { fallback });

/**
 * Detects container, codecs and release quality from a title and URL.
 */
export function analyzeStreamCodecs(text = "", url = "") {
  const combined = `${text} ${url}`.toUpperCase();
  const info = {
    audio: [],
    video: [],
    hdr: [],
    resolution: "",
    container: "",
    sourceQuality: ""
  };

  // Resolution
  if (combined.includes("2160P") || combined.includes("4K") || combined.includes("UHD")) {
    info.resolution = "4K UHD (2160p)";
  } else if (combined.includes("1080P") || combined.includes("FHD")) {
    info.resolution = "1080p FHD";
  } else if (combined.includes("720P") || combined.includes("HD")) {
    info.resolution = "720p HD";
  } else if (combined.includes("480P") || combined.includes("SD")) {
    info.resolution = "480p SD";
  }

  // Release quality
  if (combined.includes("REMUX")) {
    info.sourceQuality = T("player_diag_remux_lossless", "Remux (lossless)");
  } else if (
    combined.includes("BLURAY") ||
    combined.includes("BLU-RAY") ||
    combined.includes("BDRIP")
  ) {
    info.sourceQuality = "BluRay";
  } else if (combined.includes("WEB-DL") || combined.includes("WEBDL")) {
    info.sourceQuality = "WEB-DL";
  } else if (combined.includes("WEBRIP") || combined.includes("WEB-RIP")) {
    info.sourceQuality = "WebRip";
  } else if (combined.includes("HDTV")) {
    info.sourceQuality = "HDTV";
  }

  // Audio codecs
  if (
    combined.includes("DTS-HD") ||
    combined.includes("DTS HD") ||
    combined.includes("DTS-X") ||
    combined.includes("DTSX")
  ) {
    info.audio.push("DTS-HD MA");
  } else if (combined.includes("DTS")) {
    info.audio.push("DTS");
  }
  if (combined.includes("TRUEHD") || combined.includes("TRUE-HD")) {
    info.audio.push("Dolby TrueHD");
  }
  if (combined.includes("ATMOS")) {
    info.audio.push("Dolby Atmos");
  }
  if (
    combined.includes("EAC3") ||
    combined.includes("E-AC-3") ||
    combined.includes("E-AC3") ||
    combined.includes("DDP")
  ) {
    info.audio.push("E-AC3 (Dolby Digital Plus)");
  } else if (
    combined.includes("AC3") ||
    combined.includes("AC-3") ||
    combined.includes("DD5.1") ||
    combined.includes("DD 5.1")
  ) {
    info.audio.push("AC3 (Dolby Digital)");
  }
  if (combined.includes("AAC")) {
    info.audio.push("AAC");
  }
  if (combined.includes("FLAC")) {
    info.audio.push("FLAC");
  }
  if (combined.includes("OPUS")) {
    info.audio.push("Opus");
  }

  // Video codecs
  if (
    combined.includes("HEVC") ||
    combined.includes("H265") ||
    combined.includes("H.265") ||
    combined.includes("X265")
  ) {
    info.video.push(
      combined.includes("10BIT") || combined.includes("10-BIT") ? "HEVC (10-bit)" : "HEVC (H.265)"
    );
  } else if (
    combined.includes("AVC") ||
    combined.includes("H264") ||
    combined.includes("H.264") ||
    combined.includes("X264")
  ) {
    info.video.push("H.264 (AVC)");
  } else if (combined.includes("AV1")) {
    info.video.push("AV1");
  } else if (combined.includes("VP9")) {
    info.video.push("VP9");
  }

  // HDR
  if (
    combined.includes("DOVI") ||
    combined.includes("DOLBY VISION") ||
    /\b(DV|DVHE|DVH1)\b/.test(combined)
  ) {
    info.hdr.push("Dolby Vision");
  }
  if (combined.includes("HDR10+") || combined.includes("HDR10PLUS")) {
    info.hdr.push("HDR10+");
  } else if (combined.includes("HDR10") || combined.includes("HDR")) {
    info.hdr.push("HDR10");
  }

  // Kontener
  if (combined.includes(".MKV") || combined.includes("MKV")) {
    info.container = "MKV";
  } else if (combined.includes(".MP4") || combined.includes("MP4")) {
    info.container = "MP4";
  } else if (combined.includes(".M3U8") || combined.includes("M3U8")) {
    info.container = "HLS (M3U8)";
  } else if (combined.includes(".TS") || combined.includes(" MPEGTS")) {
    info.container = "MPEG-TS";
  }

  return info;
}

/**
 * Extracts the host name from a URL.
 */
export function extractHostName(url = "") {
  try {
    const parsed = new URL(String(url || "").trim());
    return parsed.hostname || "";
  } catch (_) {
    return "";
  }
}

/**
 * Builds a detailed, user-facing diagnosis for a playback failure.
 */
export function diagnosePlaybackFailure({
  mediaErrorCode = 0,
  httpStatus = 0,
  reason = "",
  runtimeDetail = "",
  avplayError = "",
  candidate = null,
  playbackUrl = "",
  platform = ""
} = {}) {
  const online = typeof navigator !== "undefined" ? navigator.onLine : true;
  const sourceText = `${candidate?.name || ""} ${candidate?.title || ""} ${candidate?.description || ""} ${playbackUrl || ""}`;
  const codecs = analyzeStreamCodecs(sourceText, playbackUrl);
  const parsedHttpStatus = Number(httpStatus || 0);
  const isVega =
    platform === "vega" || (typeof window !== "undefined" && window.__NUVIO_PLATFORM__ === "vega");
  const host = extractHostName(playbackUrl || candidate?.url);

  // 1. Offline device
  if (online === false) {
    return {
      category: "internet",
      badge: T("player_diag_offline_badge", "No internet connection"),
      icon: "🌐",
      title: T("player_diag_offline_title", "Local network problem"),
      explanation: T(
        "player_diag_offline_explanation",
        "The TV is not connected to the internet. Check the Wi-Fi connection in Fire TV settings."
      ),
      recommendation: T(
        "player_diag_offline_recommendation",
        "Make sure the device is online, then try again."
      ),
      host,
      codecs
    };
  }

  // 2. Server / Debrid / host errors
  if (parsedHttpStatus === 401 || parsedHttpStatus === 403) {
    return {
      category: "host",
      badge: T("player_diag_access_denied_badge", "Access denied (HTTP %1$s)", {
        status: parsedHttpStatus
      }),
      icon: "🔒",
      title: T("player_diag_access_denied_title", "Server access denied (HTTP %1$s)", {
        status: parsedHttpStatus
      }),
      explanation: T(
        "player_diag_access_denied_explanation",
        "The source server rejected playback. The direct link expired, or your Real-Debrid / AllDebrid account needs re-authorization."
      ),
      recommendation: T(
        "player_diag_access_denied_recommendation",
        "Choose another source, or refresh the Debrid account in addon settings."
      ),
      host,
      codecs
    };
  }
  if (parsedHttpStatus === 404 || parsedHttpStatus === 410) {
    return {
      category: "host",
      badge: T("player_diag_file_missing_badge", "File unavailable (HTTP %1$s)", {
        status: parsedHttpStatus
      }),
      icon: "📡",
      title: T("player_diag_file_missing_title", "File does not exist on the server"),
      explanation: T(
        "player_diag_file_missing_explanation",
        "The server reports that this video file does not exist, or the torrent is not cached in the cloud."
      ),
      recommendation: T(
        "player_diag_file_missing_recommendation",
        "Choose another source, preferably one marked as cached [RD+] or with many seeders."
      ),
      host,
      codecs
    };
  }
  if (parsedHttpStatus >= 500 && parsedHttpStatus <= 599) {
    return {
      category: "host",
      badge: T("player_diag_server_error_badge", "Server error (HTTP %1$s)", {
        status: parsedHttpStatus
      }),
      icon: "⚠️",
      title: T("player_diag_server_error_title", "Temporary source server failure"),
      explanation: T(
        "player_diag_server_error_explanation",
        "The video host reported an internal error (HTTP %1$s). The server may be overloaded.",
        { status: parsedHttpStatus }
      ),
      recommendation: T(
        "player_diag_server_error_recommendation",
        "Choose a source from a different provider/server."
      ),
      host,
      codecs
    };
  }

  // 3. Codec mismatch on Fire TV (DTS-HD, TrueHD, Dolby Vision, E-AC3/DDP)
  const hasDovi = codecs.hdr.some((h) => h.includes("Dolby Vision"));
  const normalizedRuntimeDetail =
    typeof runtimeDetail === "string" ? runtimeDetail.toLowerCase() : "";
  // Codec names in the release title are only badges. The audio diagnosis must
  // come from a real native/ffmpeg pipeline signature: a filename containing
  // DDP is not proof that the failed stream still carried E-AC3 after remuxing.
  const nativeAudioPipelineFailure =
    normalizedRuntimeDetail.includes("audiodecoder") ||
    normalizedRuntimeDetail.includes("audio decoder") ||
    normalizedRuntimeDetail.includes("linkto") ||
    normalizedRuntimeDetail.includes("link pads") ||
    normalizedRuntimeDetail.includes("inputmultiqueuesrc") ||
    normalizedRuntimeDetail.includes("novaaudiosink") ||
    normalizedRuntimeDetail.includes("audio/x-eac3") ||
    normalizedRuntimeDetail.includes("audio/x-ac3") ||
    normalizedRuntimeDetail.includes("audio/x-dts") ||
    normalizedRuntimeDetail.includes("audio/x-truehd");
  // Require GStreamer caps or an explicit EC-3 codec signature. Bare release
  // tokens such as "DDP" in a title/URL must not be treated as runtime proof.
  const signatureHasEac3 =
    normalizedRuntimeDetail.includes("audio/x-eac3") ||
    normalizedRuntimeDetail.includes("audio/eac3") ||
    normalizedRuntimeDetail.includes("ec-3");
  const signatureHasAc3 =
    !signatureHasEac3 &&
    (normalizedRuntimeDetail.includes("audio/x-ac3") ||
      normalizedRuntimeDetail.includes("audio/ac3"));
  const signatureHasDts =
    normalizedRuntimeDetail.includes("audio/x-dts") || /\bdts\b/.test(normalizedRuntimeDetail);
  const signatureHasTrueHd =
    normalizedRuntimeDetail.includes("audio/x-truehd") ||
    /\btruehd\b/.test(normalizedRuntimeDetail);
  const eac3PipelineSignature = nativeAudioPipelineFailure && (signatureHasEac3 || signatureHasAc3);
  const isPrerollTimeout =
    reason === "native-preroll-timeout" ||
    normalizedRuntimeDetail.includes("preroll") ||
    nativeAudioPipelineFailure;
  const isCodecUnsupported =
    mediaErrorCode === 3 ||
    mediaErrorCode === 4 ||
    isPrerollTimeout ||
    normalizedRuntimeDetail.includes("format") ||
    normalizedRuntimeDetail.includes("supported") ||
    normalizedRuntimeDetail.includes("decode");

  if (isVega && nativeAudioPipelineFailure) {
    const signedAudioCodecs = [];
    if (eac3PipelineSignature) signedAudioCodecs.push("E-AC3/DDP (Dolby Digital Plus)");
    if (signatureHasDts) signedAudioCodecs.push("DTS / DTS-HD");
    if (signatureHasTrueHd) signedAudioCodecs.push("Dolby TrueHD");
    const signedCodecText = signedAudioCodecs.length ? signedAudioCodecs.join(", ") : "";
    const title = eac3PipelineSignature
      ? T("player_diag_audio_eac3_title", "Audio decoding error: E-AC3/DDP (Dolby Digital Plus)")
      : signatureHasDts
        ? T("player_diag_audio_dts_title", "Audio decoding error: DTS / DTS-HD")
        : signatureHasTrueHd
          ? T("player_diag_audio_truehd_title", "Audio decoding error: Dolby TrueHD")
          : T("player_diag_audio_generic_title", "Audio decoding error in the native player");
    const explanation = signedCodecText
      ? T(
          "player_diag_audio_codec_explanation",
          "The native Vega OS pipeline reported an audio decoder error for: %1$s. It stopped before playback, even though the source may have been remuxed.",
          { codecs: signedCodecText }
        )
      : T(
          "player_diag_audio_generic_explanation",
          "The native GStreamer pipeline could not link the audio decoder and stopped before playback."
        );
    return {
      category: "format",
      badge: T("player_diag_audio_badge", "Audio decoding error"),
      icon: "🔊",
      title,
      explanation,
      recommendation: T(
        "player_diag_audio_recommendation",
        "Choose a release with AAC or stereo audio. To keep DDP, enable Dolby passthrough in Fire TV sound settings and use a TV/receiver that supports Dolby Digital Plus."
      ),
      host,
      codecs
    };
  }

  if (hasDovi && isVega) {
    return {
      category: "format",
      badge: T("player_diag_dovi_badge", "Unsupported video profile"),
      icon: "🎞️",
      title: T("player_diag_dovi_title", "Format needs a different video path"),
      explanation: T(
        "player_diag_dovi_explanation",
        "This release contains Dolby Vision (DV profile), which the native Vega OS player cannot decode locally."
      ),
      recommendation: T(
        "player_diag_dovi_recommendation",
        "Choose an HDR10 or SDR release without Dolby Vision."
      ),
      host,
      codecs
    };
  }

  if (isCodecUnsupported) {
    return {
      category: "format",
      badge: T("player_diag_format_badge", "Video/audio decoder error"),
      icon: "🎞️",
      title: T("player_diag_format_title", "The player does not support this stream"),
      explanation: isPrerollTimeout
        ? T(
            "player_diag_format_preroll_explanation",
            "The native Vega OS pipeline stalled while initializing decoders (preroll timeout). This usually means an unsupported audio track or a container error."
          )
        : T(
            "player_diag_format_code_explanation",
            "The system player reported an unsupported video codec or container (error code: %1$s).",
            { code: mediaErrorCode }
          ),
      recommendation: T(
        "player_diag_format_recommendation",
        "Choose an MP4 source, or H.264/HEVC video with AAC audio."
      ),
      host,
      codecs
    };
  }

  // 4. Startup stall
  if (reason === "startup-stall") {
    return {
      category: "stall",
      badge: T("player_diag_stall_badge", "No data from server (stall)"),
      icon: "⏱️",
      title: T("player_diag_stall_title", "The server did not start streaming video"),
      explanation: T(
        "player_diag_stall_explanation",
        "The player connected, but received no playable frames. This usually means an overloaded host, a stuck stream, or an unsupported audio/MKV format."
      ),
      recommendation: T(
        "player_diag_stall_recommendation",
        "Choose another source, or a smaller file/release."
      ),
      host,
      codecs
    };
  }

  // 5. Network failure during playback
  if (
    mediaErrorCode === 2 ||
    (typeof runtimeDetail === "string" && runtimeDetail.includes("network"))
  ) {
    return {
      category: "network",
      badge: T("player_diag_network_badge", "Server connection error"),
      icon: "⚡",
      title: T("player_diag_network_title", "Source server connection lost"),
      explanation: T(
        "player_diag_network_explanation",
        "A data transfer error occurred while connecting to the host. The server may have closed the connection, or the link is too slow."
      ),
      recommendation: T(
        "player_diag_network_recommendation",
        "Choose another source, or reconnect to the network."
      ),
      host,
      codecs
    };
  }

  // 6. Fallback
  return {
    category: "unknown",
    badge: T("player_diag_unknown_badge", "Playback error"),
    icon: "❓",
    title: T("player_diag_unknown_title", "Could not start the stream"),
    explanation: T(
      "player_diag_unknown_explanation",
      "An unexpected problem occurred while starting this item. Check the source details below."
    ),
    recommendation: T(
      "player_diag_unknown_recommendation",
      "Choose another source from the available streams."
    ),
    host,
    codecs
  };
}
