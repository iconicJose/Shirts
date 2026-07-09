import shirtWhite from "../../imports/shirt-white.png";
import shirtBlack from "../../imports/shirt-black.png";
import shirtBlue from "../../imports/shirt-blue.png";
import shirtGrey from "../../imports/shirt-grey.png";
import shirtBrown from "../../imports/shirt-brown.png";

import listingOne from "../../imports/listing-1.png";
import listingTwo from "../../imports/listing-2.png";
import listingThree from "../../imports/listing-3.png";
import listingFour from "../../imports/listing-4.png";
import listingFive from "../../imports/listing-5.png";
import listingSix from "../../imports/listing-6.png";

export type ShopProduct = {
  image: string;
  position: string;
  thumbSize: string;
  heroSize: string;
};

export const TOP_PRODUCTS: ShopProduct[] = [
  { image: shirtWhite, position: "center", thumbSize: "cover", heroSize: "cover" },
  { image: shirtBlack, position: "center", thumbSize: "cover", heroSize: "cover" },
  { image: shirtBlue, position: "center", thumbSize: "cover", heroSize: "cover" },
  { image: shirtGrey, position: "center", thumbSize: "cover", heroSize: "cover" },
  { image: shirtBrown, position: "center", thumbSize: "cover", heroSize: "cover" },
];

export const LISTING_IMAGES = [
  listingOne,
  listingTwo,
  listingThree,
  listingFour,
  listingFive,
  listingSix,
];
