// le tableau des briques fait 9 colonnes et 11 rangées, soit 99 briques au maximum
// les briques ont les couleurs suivantes :
//  G : gold, non cassable
//  S : silver, il faut 3 coups pour les casser
//  O : Orange, il faut 2 coups pour les casser
//  B : Blue
//  Y : Yellow
//  M : Magenta
//  R : Red
//  V : Vert
//  C : Cyan
//

export const gameBrickColor = {B: 'blue', C: 'cyan', G: 'gold', M: 'magenta', O: 'salmon', R: 'red', S: 'silver', V: 'green', Y: 'yellow'}
export const gameBrickCount = {B: 1, C: 1, G: 100000, M: 1, O: 2, R: 1, S: 3, V: 1, Y: 1}

// les niveaux du jeu Arkanoid
// https://strategywiki.org/wiki/Arkanoid/Walkthrough
export const gameLevels = [
  [ // 1
    '---------',
    '---------',
    'SSSSSSSSS',
    'OOOOOOOOO',
    'YYYYYYYYY',
    'BBBBBBBBB',
    'MMMMMMMMM',
    'VVVVVVVVV',
    '---------',
    '---------',
    '---------'
  ], [ // 2
    'O--------',
    'BO-------',
    'BCO------',
    'BCVO-----',
    'BCVMO----',
    'BCVMYO---',
    'BCVMYBO--',
    'BCVMYBCO-',
    'SSSSSSSSO',
    '---------',
    '---------'
  ], [ // 3
    'OOOOOOOOO',
    '---------',
    'GGGGGGYYY',
    '---------',
    'MMMMMMMMM',
    '---------',
    'MMMGGGGGG',
    '---------',
    'BBBBBBBBB',
    '---------',
    'GGGGGGCCC'
  ], [ // 4
    '---------',
    'YSBM-MOCY',
    'SBMO-OCYS',
    'BMOC-CYSB',
    'MOCY-YSBM',
    'OCYS-SBMO',
    'CYSB-BMOC',
    'YSBM-MOCY',
    'SBMO-OCYS',
    '---------',
    '---------'
  ], [ // 5
    'YY-----YY',
    '-YY---YY-',
    '-SSSSSSS-',
    '-SSSSSSS-',
    '-SOSSSOS-',
    'SSSSSSSSS',
    'SSSSSSSSS',
    'S-S---S-S',
    'S-S---S-S',
    '--S---S--',
    '---S-S---'
  ], [ // 6
    'B-V-C-V-B',
    'B-V-C-V-B',
    'B-V-C-V-B',
    'B-V-C-V-B',
    'B-OYOYO-B',
    'B-V-C-V-B',
    'B-V-C-V-B',
    'B-V-C-V-B',
    'B-O-C-O-B',
    'B-V-C-V-B',
    '---------'
  ], [ // 7
    '---VVM---',
    '--VVMMC--',
    '-VVMMCCY-',
    'VVMMCCYYB',
    'VMMCCYYBB',
    'MMCCYYBBV',
    'MCCYYBBVV',
    '-CYYBBVV-',
    '--YBBVV--',
    '---BVV---',
    '---------'
  ], [ // 8
    'G-G---G-G',
    '----B----',
    '---GYG---',
    'G---M---G',
    '--G-C-G--',
    'G---M---G',
    '---GYG---',
    '----B----',
    '--G---G--',
    '---------',
    '-G-G-G-G-'
  ], [ // 9
    '---------',
    '---------',
    '-G-G-G-G-',
    '-GMG-GMG-',
    '-GGG-GGG-',
    '---------',
    '--MCCCM--',
    '--MVVVM--',
    '--MBBBM--',
    '--MYYYM--',
    '---------'
  ], [ // 10
    '-G-------',
    '---------',
    '-G---M---',
    '-G--MBM--',
    '-G-MBCBM-',
    '-GMBCSCBM',
    '-G-MBCBM-',
    '-G--MBM--',
    '-G---M---',
    '-G-------',
    '-G-------',
    '-GGGGGGGG'
  ], [ // 11
    '---------',
    'SSSSSSSSS',
    'S-------S',
    'S-SSSSS-S',
    'S-S---S-S',
    'S-S-S-S-S',
    'S-S---S-S',
    'S-SSSSS-S',
    'S-------S',
    'SSSSSSSSS'
  ], [ // 12
    'GGGGGGGGG',
    '-----G-MG',
    '--GB-G--G',
    '--G--GC-G',
    '--G-YG--G',
    '--G----VG',
    '--GR----G',
    '--GGGGGGG'
  ], [ // 13
    '-YYY-YYY-',
    '-MMM-VVV-',
    '-BBB-RRR-',
    '-RRR-BBB-',
    '-VVV-MMM-',
    '-CCC-YYY-'
  ], [ // 14
    'BBBBBBBBB',
    'G-------G',
    'BBBBBBBBB',
    '---------',
    'OSSSSSSSO',
    'G-------G',
    'OSSSSSSSO',
    '---------',
    'RRRRRRRRR',
    'G-------G',
    'RRRRRRRRR'
  ], [ // 15
    'CMGCCCGMC',
    'CMYGCGVMC',
    'CMYYMVVMC',
    'CMYYMVVMC',
    'CMYYMVVMC',
    'CSYYMVVSC',
    'CCSYMVSCC',
    'CCCSMSCCC'
  ], [ // 16
    '----G----',
    '--CC-CC--',
    'CC--G--CC',
    '--YY-YY--',
    'YY--G--YY',
    '--VV-VV--',
    'VV--G--VV',
    '--RR-RR--',
    'RR--G--RR'
  ], [ // 17
    '----S----',
    '--BBSVV--',
    '-BBYYYVV-',
    'BBYYYYYVV',
    'BBYYYYYVV',
    'BBYYYYYVV',
    'S-S-S-S-S',
    '----S----',
    '----S----',
    '--G-G----',
    '--GGG----',
    '---G-----'
  ], [ // 18
    'OYYYYYYYO',
    'OGYYYYYGO',
    'O-GYYYG-O',
    'O-MGYGC-O',
    'O-M-S-C-O',
    'O-M-V-C-O',
    'O-M-V-C-O',
    'O-M-V-C-O',
    'OGM-V-CGO'
  ], [ // 19
    '-GGGGGGG-',
    '-RBMGMBR-',
    '-RBMGMBR-',
    '-RBMGMBR-',
    '-RBMYMBR-',
    '-RBMGMBR-',
    '-RBMGMBR-',
    '-RBMGMBR-',
    '-GGGGGGG-'
  ], [ // 20
    'GYGCGVGRG',
    'GSGSGSGSG',
    '---------',
    'G-G-G-G-G',
    'GMG-G-G-G',
    'G-GMG-G-G',
    'G-G-GMG-G',
    'G-G-G-GMG'
  ], [ // 21
    '-GOOOOOG-',
    '-G-RRR-G-',
    '-G-VVV-G-',
    '-G-BBB-G-',
    '-G-----G-',
    '-GCCCCCG-',
    '---------',
    '---------',
    '-GGGGGGG-'
  ], [ // 22
    'YYYYYYYYY',
    'YYYYYYYYY',
    '---------',
    'R-GRRRG-R',
    'R-GRRRG-R',
    'R-GRRRG-R',
    '---------',
    'MMMMMMMMM',
    'MMMMMMMMM'
  ], [ // 23
    'CCCCCCCCC',
    '---------',
    '--SSS-SSS',
    '--SVS-SVS',
    '--SSS-SSS',
    '---------',
    '-SSS-SSS-',
    '-SVS-SVS-',
    '-SSS-SSS-',
    '---------',
    'SSS-SSS--',
    'SVS-SVS--',
    'SSS-SSS--'
  ], [ // 24
    '--YYYYY--',
    '--YYYYY--',
    '--YBYBY--',
    '-YBBYBBY-',
    '-BBBBBBB-',
    'BBBBBBBBB',
    'BBBBBBBBB'
  ], [ // 25
    'MMMMMMMMM',
    'YYYYYYYYY',
    'GGGSSSGGG',
    'RRG---GRR',
    'RRG---GRR',
    '---------',
    '---------',
    '--GVVVG--',
    '--GVVVG--',
    'SSGGGGGSS'
  ], [ // 26
    '--SSS----',
    '-G---G---',
    'G--C--G--',
    'G-VVV-G--',
    'G-MMM-G--',
    'G--M--G--',
    '-G---G---',
    '--GGG----'
  ], [ // 27
    '---------',
    '---------',
    '---------',
    'SSSSSSSSS',
    'YYYYYYYYY',
    'SSSSSSSSS',
    '---------',
    'SSSSSSSSS',
    'RRRRRRRRR',
    'SSSSSSSSS'
  ], [ // 28
    '---------',
    'BBBBBBBBB',
    'BGGMGMGGB',
    'BG-----GB',
    'BGM---MGB',
    'BGMM-MMGB',
    '-BGMMMGB-',
    '--BGMGB--',
    '---BMB---',
    '----B----'
  ], [ // 29
    'YYYG-GYYY',
    'MMMG-GMMM',
    'GVGG-GVGG',
    'BBBG-GBBB',
    'RRRG-GRRR',
    'SVSG-GSVS',
    'CCCG-GCCC',
    'OOOG-GOOO'
  ], [ // 30
    'YM-------',
    'YMBR-----',
    'YMBRVC---',
    'YMBRVCYM-',
    'SMBRVCYMB',
    '-GSRVCYMB',
    '---GSCYMB',
    '-----GSMB',
    '-------GS'
  ], [ // 31
    'V-R-B-M-Y',
    'S-S-S-S-S',
    '-V-R-B-M-',
    '-S-S-S-S-',
    'C-V-R-B-M',
    'S-S-S-S-S',
    '-C-V-R-B-',
    '-S-S-S-S-',
    'Y-C-V-R-B',
    'S-S-S-S-S'
  ], [ // 32
    '-G-G-G-G-',
    '-G-G-G-G-',
    '-G-G-GVV-',
    '-G-G-G-G-',
    '-G-GRRRR-',
    '-G-G-G-G-',
    '-GBBBBBB-',
    'YYYYYYYYY',
    'SSSSSSSSS'
  ]
]

export const gameUnbreakable = gameLevels.map(level => {
  const bricks = level.flatMap(a => a.split(''))
  return bricks.reduce((acc, b) => b === 'G' ? acc + 1 : acc, 0)
})

// Les pilules sont des bonus qui apparaissent lorsque l'on casse une brique,
// qui tombent ensuite et qui sont activés s'ils touchent la raquette avant leur arrivée au sol
// * magenta : la balle va coller au lieu de rebondir sur la raquette, trois fois
// * rouge : une vie supplémentaire
// * bleu : la balle accélère
// * cyan : la balle ralentit
// * vert foncé : la taille de la raquette diminue
// * vert clair : la taille de la raquette augmente
// * jaune : la balle ne rebondit pas sur les briques, mais les traverse (sauf les dorées)
// * orange : fait apparaître une nouvelle balle
// * argent : crée un mur derrière, qui renvoie trois fois la balle

export const gamePills = [
  {dy: 0.12, w: 32, h: 12.6, color: 'magenta', bonus: 'pasted', prob: 0.05},
  {dy: 0.11, w: 32, h: 12.6, color: 'red', bonus: 'life', prob: 0.03},
  {dy: 0.13, w: 32, h: 12.6, color: 'blue', bonus: 'fast', prob: 0.06},
  {dy: 0.14, w: 32, h: 12.6, color: 'cyan', bonus: 'slow', prob: 0.05},
  {dy: 0.18, w: 32, h: 12.6, color: 'green', bonus: 'expand', prob: 0.08},
  {dy: 0.19, w: 32, h: 12.6, color: 'lime', bonus: 'shrink', prob: 0.07},
  {dy: 0.2, w: 32, h: 12.6, color: 'yellow', bonus: 'through', prob: 0.08},
  {dy: 0.16, w: 32, h: 12.6, color: 'orange', bonus: 'ball', prob: 0.10},
  {dy: 0.15, w: 32, h: 12.6, color: 'silver', bonus: 'wall', prob: 0.07}
]
