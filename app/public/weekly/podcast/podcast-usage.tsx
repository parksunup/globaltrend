"use client";
import { useEffect } from "react";
import { recordPublicUsage } from "../../../../lib/public-usage-client";

export default function PodcastUsage({issueKey}:{issueKey:string}) {
  useEffect(() => {
    const audio = document.querySelector<HTMLAudioElement>('audio[data-public-podcast]');
    if (!audio) return;
    const onPlay = () => recordPublicUsage('podcast_play',{path:'/public/weekly/podcast',itemId:issueKey});
    audio.addEventListener('play',onPlay);
    return () => audio.removeEventListener('play',onPlay);
  },[issueKey]);
  return null;
}
