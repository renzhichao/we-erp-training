import { useEffect, useState } from 'react';

const MOBILE_BREAKPOINT = 768;
const TABLET_BREAKPOINT = 992;
const DESKTOP_BREAKPOINT = 1200;

interface DeviceInfo {
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
}

function getDeviceInfo(width: number): DeviceInfo {
  if (width < MOBILE_BREAKPOINT) {
    return { isMobile: true, isTablet: false, isDesktop: false };
  }
  if (width < TABLET_BREAKPOINT) {
    return { isMobile: false, isTablet: true, isDesktop: false };
  }
  if (width < DESKTOP_BREAKPOINT) {
    return { isMobile: false, isTablet: false, isDesktop: true };
  }
  return { isMobile: false, isTablet: false, isDesktop: true };
}

export function useDeviceDetect(): DeviceInfo {
  const [deviceInfo, setDeviceInfo] = useState<DeviceInfo>(() =>
    getDeviceInfo(typeof window !== 'undefined' ? window.innerWidth : 1200),
  );

  useEffect(() => {
    const handleResize = () => {
      setDeviceInfo(getDeviceInfo(window.innerWidth));
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return deviceInfo;
}
