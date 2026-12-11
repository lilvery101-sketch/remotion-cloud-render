import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { loadFont } from '@remotion/google-fonts/NotoSansSC';

const { fontFamily } = loadFont();

export type MainVideoProps = {
  title: string;
  subtitle: string;
};

export const MainVideo: React.FC<MainVideoProps> = ({ title, subtitle }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const titleScale = spring({
    frame,
    fps,
    config: { damping: 14, stiffness: 120 },
  });

  const subtitleOpacity = interpolate(frame, [15, 40], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const badgeProgress = interpolate(frame, [0, 89], [0, 100], {
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        background:
          'linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #312e81 100%)',
        justifyContent: 'center',
        alignItems: 'center',
        fontFamily,
        color: '#f8fafc',
        padding: 64,
      }}
    >
      <div
        style={{
          transform: `scale(${titleScale})`,
          fontSize: 58,
          fontWeight: 700,
          textAlign: 'center',
          letterSpacing: 2,
          marginBottom: 24,
          textShadow: '0 8px 32px rgba(0, 0, 0, 0.45)',
        }}
      >
        {title}
      </div>

      <div
        style={{
          opacity: subtitleOpacity,
          fontSize: 30,
          fontWeight: 400,
          color: '#a5b4fc',
          textAlign: 'center',
          marginBottom: 48,
        }}
      >
        {subtitle}
      </div>

      <div
        style={{
          width: 480,
          height: 10,
          backgroundColor: 'rgba(255,255,255,0.18)',
          borderRadius: 999,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${badgeProgress}%`,
            height: '100%',
            background: 'linear-gradient(90deg, #38bdf8, #818cf8)',
            borderRadius: 999,
          }}
        />
      </div>

      <div
        style={{
          position: 'absolute',
          bottom: 36,
          fontSize: 20,
          color: 'rgba(226, 232, 240, 0.75)',
        }}
      >
        Frame {frame + 1} / 90
      </div>
    </AbsoluteFill>
  );
};
