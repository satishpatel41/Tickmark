export interface PaneRect {
  top: number;
  height: number;
}

export interface Layout {
  width: number;
  height: number;
  plotWidth: number;
  axisWidth: number;
  timeAxisHeight: number;
  main: PaneRect;
  volume: PaneRect | null;
}

export function computeLayout(
  width: number,
  height: number,
  showVolume: boolean,
  axisWidth = 72,
  timeAxisHeight = 26,
): Layout {
  const body = Math.max(0, height - timeAxisHeight);
  const wantVolume = showVolume && body >= 160;
  const volHeight = wantVolume ? Math.round(body * 0.2) : 0;
  const mainHeight = body - volHeight;
  return {
    width,
    height,
    plotWidth: Math.max(0, width - axisWidth),
    axisWidth,
    timeAxisHeight,
    main: { top: 0, height: mainHeight },
    volume: wantVolume ? { top: mainHeight, height: volHeight } : null,
  };
}
