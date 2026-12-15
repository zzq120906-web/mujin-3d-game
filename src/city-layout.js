const layout = {
  title: '沈阳市苏家屯区市区',
  version: 2,
  coordinateReference: {
    west: 123.320000,
    east: 123.354298,
    north: 41.672800,
    south: 41.645800,
    longitudeMeters: 83300,
    latitudeMeters: 111000
  },
  width: 2850,
  depth: 3000,
  streetsEW: [
    { name: '白松路', z: 110, width: 18, type: 'arterial' },
    { name: '乔松路', z: 390, width: 16, type: 'secondary' },
    { name: '青松西路', z: 700, width: 17, type: 'secondary' },
    { name: '雪松路', z: 920, width: 24, type: 'arterial' },
    { name: '枫杨路', z: 1140, width: 22, type: 'arterial' },
    { name: '白杨路', z: 1480, width: 18, type: 'secondary' },
    { name: '香杨路', z: 2050, width: 20, type: 'secondary' },
    { name: '金桂路', z: 2940, width: 22, type: 'arterial' }
  ],
  streetsNS: [
    { name: '沈海高速 G15', x: 90, width: 36, type: 'highway' },
    { name: '瑰香街', x: 270, width: 15, type: 'secondary' },
    { name: '丁香街', x: 600, width: 19, type: 'arterial' },
    { name: '桂花街', x: 1027, width: 16, type: 'secondary' },
    { name: '百合街', x: 1320, width: 15, type: 'secondary' },
    { name: '含笑街', x: 1580, width: 15, type: 'local' },
    { name: '牡丹街', x: 1840, width: 17, type: 'secondary' },
    { name: '文竹街', x: 2110, width: 15, type: 'local' },
    { name: '秋菊街', x: 2380, width: 15, type: 'local' },
    { name: '海棠街', x: 2590, width: 17, type: 'secondary' },
    { name: '迎春街', x: 2760, width: 21, type: 'arterial' }
  ],
  canal: { name: '八一干渠', x: 30, width: 16 },
  bridge: {
    name: '雪松路跨线桥',
    startX: -260,
    endX: 859,
    centerZ: 920,
    totalLength: 1119,
    mainSpan: 535,
    width: 37,
    deckHeight: 8.25,
    highwayClearance: 6.84,
    lanes: 6
  },
  landmarks: {
    school: {
      name: '雪松路小学',
      address: '桂花街138号',
      x: (123.332371 - 123.320000) * 83300,
      z: (41.672800 - 41.670180) * 111000,
      width: 190,
      depth: 145
    },
    station: {
      name: '苏家屯站',
      address: '枫杨路1号',
      x: 2765,
      z: (41.672800 - 41.662530) * 111000
    }
  },
  parks: [
    { name: '街旁绿地（示意）', x: 495, z: 520, width: 170, depth: 125 },
    { name: '社区绿地（示意）', x: 1510, z: 1710, width: 205, depth: 145 },
    { name: '水景绿地（示意）', x: 2445, z: 1010, width: 275, depth: 210, water: true },
    { name: '林荫绿地（示意）', x: 790, z: 2130, width: 185, depth: 130 },
    { name: '南部绿地（示意）', x: 2070, z: 2540, width: 220, depth: 150 }
  ]
};

export default layout;