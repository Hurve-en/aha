export type Landmark = {
  name: string;
  otherNames?: string[];
  /** The areas it is in. More than one when it crosses a border, or when sources disagree. */
  areaIds: string[];
};

/** Places people name when asked where they are. The plan keeps only the area. */
export const LANDMARKS: Landmark[] = [
  { name: 'Ayala Center Cebu', areaIds: ['cebu-city-luz'] },
  { name: 'Carbon Market', areaIds: ['cebu-city-ermita'] },
  { name: 'Cebu Business Park', areaIds: ['cebu-city-hipodromo', 'cebu-city-luz'] },
  { name: "Cebu Doctors' Hospital", otherNames: ["Cebu Doctors' University Hospital"], areaIds: ['cebu-city-capitol-site'] },
  { name: 'Cebu Normal University', otherNames: ['CNU'], areaIds: ['cebu-city-san-antonio'] },
  { name: 'Chong Hua Hospital', areaIds: ['cebu-city-capitol-site'] },
  { name: 'Colon Street', areaIds: ['cebu-city-kalubihan', 'cebu-city-pari-an'] },
  { name: 'Fuente Osmeña', areaIds: ['cebu-city-santa-cruz'] },
  { name: 'Gaisano Country Mall', areaIds: ['cebu-city-apas', 'cebu-city-banilad'] },
  { name: 'Gaisano Fiesta Mall Tabunok', areaIds: ['talisay-city'] },
  { name: 'Gaisano Grand Mactan', areaIds: ['lapu-lapu-city-basak'] },
  { name: 'Gaisano Grand Talamban', areaIds: ['cebu-city-talamban'] },
  { name: 'Gaisano Island Mall', otherNames: ['Gaisano Mactan Island Mall'], areaIds: ['lapu-lapu-city-pajo'] },
  { name: 'IT Park', otherNames: ['Cebu IT Park'], areaIds: ['cebu-city-apas'] },
  { name: 'Mactan airport', otherNames: ['Cebu airport', 'MCIA'], areaIds: ['lapu-lapu-city-pusok'] },
  { name: 'Mactan Newtown', areaIds: ['lapu-lapu-city-mactan'] },
  { name: 'North Bus Terminal', otherNames: ['Cebu North Bus Terminal'], areaIds: ['cebu-city-mabolo'] },
  { name: 'Pacific Mall', areaIds: ['mandaue-city-ibabao-estancia'] },
  { name: 'Parkmall', otherNames: ['Park Mall'], areaIds: ['mandaue-city-tipolo'] },
  { name: 'Provincial Capitol', otherNames: ['Cebu Provincial Capitol'], areaIds: ['cebu-city-capitol-site'] },
  { name: 'Robinsons Fuente', areaIds: ['cebu-city-santa-cruz'] },
  { name: 'Robinsons Galleria', areaIds: ['cebu-city-tejero'] },
  { name: 'SM City Cebu', areaIds: ['cebu-city-mabolo'] },
  { name: 'SM City Consolacion', areaIds: ['consolacion'] },
  { name: 'SM J Mall', otherNames: ['JMall', 'J Centre Mall'], areaIds: ['mandaue-city-bakilid'] },
  { name: 'SM Seaside', areaIds: ['cebu-city-mambaling'] },
  { name: 'Southwestern University', otherNames: ['SWU'], areaIds: ['cebu-city-sambag-ii'] },
  { name: 'Tabunok', areaIds: ['talisay-city'] },
  { name: 'UC Main', otherNames: ['University of Cebu Main Campus'], areaIds: ['cebu-city-kalubihan'] },
  { name: 'UP Cebu', otherNames: ['University of the Philippines Cebu'], areaIds: ['cebu-city-camputhaw', 'cebu-city-lahug'] },
  { name: 'USC Downtown', otherNames: ['University of San Carlos Downtown'], areaIds: ['cebu-city-kamagayan'] },
  { name: 'USC Talamban', otherNames: ['University of San Carlos Talamban'], areaIds: ['cebu-city-talamban'] },
  { name: 'Vicente Sotto Hospital', otherNames: ['Vicente Sotto Memorial Medical Center', 'VSMMC'], areaIds: ['cebu-city-sambag-ii'] },
];
