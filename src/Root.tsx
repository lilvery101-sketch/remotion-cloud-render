import React from 'react';
import { Composition } from 'remotion';
import { MainVideo } from './MainVideo';

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="MainVideo"
        component={MainVideo}
        durationInFrames={90}
        fps={30}
        width={1280}
        height={720}
        defaultProps={{
          title: 'Remotion AWS Lambda 云端渲染测试',
          subtitle: 'ARM64 省额度架构 · 中文字体渲染验证成功',
        }}
      />
    </>
  );
};
