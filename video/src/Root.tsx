import React from 'react';
import {Composition} from 'remotion';
import {LapidIntro} from './LapidIntro';

export const Root: React.FC = () => (
  <Composition
    id="LapidIntro"
    component={LapidIntro}
    durationInFrames={720}
    fps={30}
    width={1920}
    height={1080}
  />
);
