/**
 * One size for every banner (offer banners and advertisement banners): a wide strip, 16:5 (3.2 : 1), for example 1600 x 500.
 * Pictures are cropped to this when chosen, and shown filling it (rounded corners) wherever a banner appears.
 */
export const BANNER_ASPECT: [number, number] = [16, 5];
export const BANNER_RATIO = BANNER_ASPECT[0] / BANNER_ASPECT[1];
export const BANNER_HINT = 'A wide banner (16:5), for example 1600 x 500. Keep text and logos away from the edges.';
