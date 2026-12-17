import React from 'react';
import {Composition} from 'remotion';
import {LapidIntro} from './LapidIntro';

// 60 s à 30 i/s. LapidIntro = version française, LapidIntroEN = version anglaise.
export const Root: React.FC = () => (
  <>
    <Composition id="LapidIntro" component={LapidIntro} durationInFrames={1800} fps={30} width={1920} height={1080} defaultProps={{lang: 'fr' as const}} />
    <Composition id="LapidIntroEN" component={LapidIntro} durationInFrames={1800} fps={30} width={1920} height={1080} defaultProps={{lang: 'en' as const}} />
  </>
);
