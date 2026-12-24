/** Stable fictional exhibition challenge identities and layouts. Distinct from free hall. */
export const EXHIBITION_CONTRACT_IDS=['expo-small','expo-island','expo-tenants'] as const;
export type ExhibitionContractId=typeof EXHIBITION_CONTRACT_IDS[number];
export const exhibitionContractId=(id:unknown):id is ExhibitionContractId=>EXHIBITION_CONTRACT_IDS.includes(id as ExhibitionContractId);
export const EXHIBITION_CHALLENGE_SEED=20261224;
