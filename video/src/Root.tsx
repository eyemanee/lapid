import React from 'react';
import {Composition} from 'remotion';
import {LapidAd} from './LapidAd';
import {LapidIntro as LapidIntroV2} from './LapidIntro';
import {LapidVertical} from './LapidVertical';

// LapidVertical / LapidVerticalEN = la pub 9:16 de l'app Android (25 s à 60 i/s), rendue par GitHub Actions.
// LapidIntro / LapidIntroEN = la pub 16:9 (40 s à 30 i/s), rendue par GitHub Actions.
// LapidIntroV2 / LapidIntroV2EN = l'ancienne présentation de 60 s, gardée pour le studio.
export const Root: React.FC = () => (
  <>
    <Composition id="LapidVertical" component={LapidVertical} durationInFrames={1500} fps={60} width={1080} height={1920} defaultProps={{lang: 'fr' as const}} />
    <Composition id="LapidVerticalEN" component={LapidVertical} durationInFrames={1500} fps={60} width={1080} height={1920} defaultProps={{lang: 'en' as const}} />
    <Composition id="LapidIntro" component={LapidAd} durationInFrames={1200} fps={30} width={1920} height={1080} defaultProps={{lang: 'fr' as const}} />
    <Composition id="LapidIntroEN" component={LapidAd} durationInFrames={1200} fps={30} width={1920} height={1080} defaultProps={{lang: 'en' as const}} />
    <Composition id="LapidIntroV2" component={LapidIntroV2} durationInFrames={1800} fps={30} width={1920} height={1080} defaultProps={{lang: 'fr' as const}} />
    <Composition id="LapidIntroV2EN" component={LapidIntroV2} durationInFrames={1800} fps={30} width={1920} height={1080} defaultProps={{lang: 'en' as const}} />
  </>
);
