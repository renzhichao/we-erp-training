import { useRef, useCallback, useEffect, useState } from 'react';

interface SwipeHandlers {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  onSwipeUp?: () => void;
  onSwipeDown?: () => void;
  threshold?: number;
}

interface SwipeState {
  direction: 'left' | 'right' | 'up' | 'down' | null;
  isSwiping: boolean;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
}

/**
 * Custom hook for handling swipe gestures on mobile devices
 * Supports horizontal and vertical swipes with configurable threshold
 */
export function useSwipeGesture(handlers: SwipeHandlers) {
  const {
    onSwipeLeft,
    onSwipeRight,
    onSwipeUp,
    onSwipeDown,
    threshold = 50,
  } = handlers;

  const [state, setState] = useState<SwipeState>({
    direction: null,
    isSwiping: false,
    startX: 0,
    startY: 0,
    currentX: 0,
    currentY: 0,
  });

  const touchStartRef = useRef({ x: 0, y: 0 });
  const touchStartTimeRef = useRef(0);

  const handleTouchStart = useCallback(
    (e: React.TouchEvent | TouchEvent) => {
      const touch = e.touches[0];
      touchStartRef.current = { x: touch.clientX, y: touch.clientY };
      touchStartTimeRef.current = Date.now();

      setState({
        direction: null,
        isSwiping: true,
        startX: touch.clientX,
        startY: touch.clientY,
        currentX: touch.clientX,
        currentY: touch.clientY,
      });
    },
    [],
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent | TouchEvent) => {
      const touch = e.touches[0];
      const deltaX = touch.clientX - touchStartRef.current.x;
      const deltaY = touch.clientY - touchStartRef.current.y;

      setState((prev) => ({
        ...prev,
        currentX: touch.clientX,
        currentY: touch.clientY,
        direction:
          Math.abs(deltaX) > Math.abs(deltaY)
            ? deltaX > 0
              ? 'right'
              : 'left'
            : deltaY > 0
              ? 'down'
              : 'up',
      }));
    },
    [],
  );

  const handleTouchEnd = useCallback(() => {
    const deltaX = state.currentX - state.startX;
    const deltaY = state.currentY - state.startY;
    const deltaTime = Date.now() - touchStartTimeRef.current;

    // Minimum velocity check (pixels per millisecond)
    const velocity = Math.sqrt(deltaX * deltaX + deltaY * deltaY) / deltaTime;
    const minVelocity = 0.3;

    if (velocity < minVelocity) {
      setState((prev) => ({ ...prev, isSwiping: false }));
      return;
    }

    // Determine primary direction
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      // Horizontal swipe
      if (Math.abs(deltaX) > threshold) {
        if (deltaX > 0 && onSwipeRight) {
          onSwipeRight();
        } else if (deltaX < 0 && onSwipeLeft) {
          onSwipeLeft();
        }
      }
    } else {
      // Vertical swipe
      if (Math.abs(deltaY) > threshold) {
        if (deltaY > 0 && onSwipeDown) {
          onSwipeDown();
        } else if (deltaY < 0 && onSwipeUp) {
          onSwipeUp();
        }
      }
    }

    setState((prev) => ({ ...prev, isSwiping: false }));
  }, [state, threshold, onSwipeLeft, onSwipeRight, onSwipeUp, onSwipeDown]);

  const touchHandlers = {
    onTouchStart: handleTouchStart,
    onTouchMove: handleTouchMove,
    onTouchEnd: handleTouchEnd,
  };

  return { state, touchHandlers };
}

/**
 * Higher-order component that adds swipe gesture support to any component
 */
export function withSwipeGesture<T extends React.HTMLAttributes<HTMLElement>>(
  Component: React.ComponentType<T>,
  handlers: SwipeHandlers,
) {
  return function SwipeComponent(props: T) {
    const { touchHandlers } = useSwipeGesture(handlers);

    return <Component {...props} {...touchHandlers} />;
  };
}

/**
 * Hook for swipeable list items (like approval cards)
 * Supports swipe left/right to reveal actions
 */
export function useSwipeableListItem(onDelete?: () => void, onEdit?: () => void) {
  const [offset, setOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startXRef = useRef(0);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    startXRef.current = e.touches[0].clientX;
    setIsDragging(true);
  }, []);

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (!isDragging) return;

      const currentX = e.touches[0].clientX;
      const deltaX = currentX - startXRef.current;
      const maxOffset = 160; // 80px per action button

      // Constrain offset
      const constrainedOffset = Math.max(
        -maxOffset,
        Math.min(maxOffset, deltaX),
      );
      setOffset(constrainedOffset);
    },
    [isDragging],
  );

  const handleTouchEnd = useCallback(() => {
    setIsDragging(false);

    // Snap to position based on offset
    const SNAP_THRESHOLD = 80;
    const ACTION_BUTTON_WIDTH = 80;

    if (offset > SNAP_THRESHOLD) {
      // Swipe right - reveal edit action
      setOffset(ACTION_BUTTON_WIDTH);
      onEdit?.();
    } else if (offset < -SNAP_THRESHOLD) {
      // Swipe left - reveal delete action
      setOffset(-ACTION_BUTTON_WIDTH * 2);
      onDelete?.();
    } else {
      // Snap back
      setOffset(0);
    }
  }, [offset, onDelete, onEdit]);

  const touchHandlers = {
    onTouchStart: handleTouchStart,
    onTouchMove: handleTouchMove,
    onTouchEnd: handleTouchEnd,
  };

  const style = {
    transform: `translateX(${offset}px)`,
    transition: isDragging ? 'none' : 'transform 0.3s ease-out',
  };

  return { touchHandlers, style, offset, isDragging };
}