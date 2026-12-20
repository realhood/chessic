// Asks for a store rating once, only after the player has had some good moments (store rules: asking is fine,
// rewarding a rating is not).
export const STORE_URL = 'https://chromewebstore.google.com/detail/chessic-chess-opening-tra/hhfchgljagchbachgeejffnaieoacdho';
export const REVIEW_URL = `${STORE_URL}/reviews?utm_source=chessic&utm_medium=extension&utm_campaign=rating-prompt`;
export const GOOD_MOMENTS_BEFORE_ASKING = 10;

export const shouldAskForRating = (goodMoments: number, answered: boolean) =>
  !answered && goodMoments >= GOOD_MOMENTS_BEFORE_ASKING;
