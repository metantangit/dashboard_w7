export interface WatchlistVisibility {
  showConnectionNotice: boolean;
  showStockCards: boolean;
}

export function getWatchlistVisibility(
  allFailed: boolean,
): WatchlistVisibility {
  return {
    showConnectionNotice: allFailed,
    showStockCards: true,
  };
}
