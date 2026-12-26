export interface NextPlayScene {
  owner:string;
  areaId:string;
  mode:'chat'|'area'|'contacts';
  selectedVariantId?:string;
  focusId:string;
  focusKind?:'enhancement';
  chatOwner:string;
  chatChannel?:string;
  presentationAreaId?:string;
  presentationRunId?:string;
}
