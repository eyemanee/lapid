import React from 'react';
import {Composition} from 'remotion';
import {LapidAd} from './LapidAd';
import {LapidIntro as LapidIntroV2} from './LapidIntro';
import {LapidShort} from './LapidShorts';
import {LapidShort2, SHORTS2} from './LapidShorts2';
import {LapidVertical} from './LapidVertical';
import {StoreFeature, StoreIcon, StoreShot} from './LapidStore';

// LapidVertical / LapidVerticalEN = la pub 9:16 de l'app Android (25 s à 60 i/s), rendue par GitHub Actions.
// LapidIntro / LapidIntroEN = la pub 16:9 (40 s à 30 i/s), rendue par GitHub Actions.
// LapidShort-* = les Shorts YouTube (17 s à 30 i/s), rendus par GitHub Actions.
// LapidIntroV2 / LapidIntroV2EN = l'ancienne présentation de 60 s, gardée pour le studio.
export const Root: React.FC = () => (
  <>
    <Composition id="LapidVertical" component={LapidVertical} durationInFrames={1500} fps={60} width={1080} height={1920} defaultProps={{lang: 'fr' as const}} />
    <Composition id="LapidVerticalEN" component={LapidVertical} durationInFrames={1500} fps={60} width={1080} height={1920} defaultProps={{lang: 'en' as const}} />
    <Composition id="LapidIntro" component={LapidAd} durationInFrames={1200} fps={30} width={1920} height={1080} defaultProps={{lang: 'fr' as const}} />
    <Composition id="LapidIntroEN" component={LapidAd} durationInFrames={1200} fps={30} width={1920} height={1080} defaultProps={{lang: 'en' as const}} />
    {(['secret', 'orbes', 'serveur', 'cinq'] as const).map((topic) => (
      <Composition key={topic} id={`LapidShort-${topic}`} component={LapidShort} durationInFrames={510} fps={30} width={1080} height={1920} defaultProps={{topic}} />
    ))}
    {Object.keys(SHORTS2).map((topic) => (
      <Composition key={topic} id={`LapidShort-${topic}`} component={LapidShort2} durationInFrames={510} fps={30} width={1080} height={1920} defaultProps={{topic}} />
    ))}
    {(['fr', 'en'] as const).map((lang) => (
      <React.Fragment key={lang}>
        <Composition id={`LapidStoreShot-${lang}`} component={StoreShot} durationInFrames={5} fps={1} width={1080} height={1920} defaultProps={{lang}} />
        <Composition id={`LapidStoreFeature-${lang}`} component={StoreFeature} durationInFrames={1} fps={1} width={1024} height={500} defaultProps={{lang}} />
      </React.Fragment>
    ))}
    <Composition id="LapidStoreIcon" component={StoreIcon} durationInFrames={1} fps={1} width={512} height={512} />
    <Composition id="LapidIntroV2" component={LapidIntroV2} durationInFrames={1800} fps={30} width={1920} height={1080} defaultProps={{lang: 'fr' as const}} />
    <Composition id="LapidIntroV2EN" component={LapidIntroV2} durationInFrames={1800} fps={30} width={1920} height={1080} defaultProps={{lang: 'en' as const}} />
  </>
);
