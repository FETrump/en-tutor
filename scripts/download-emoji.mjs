import { mkdir, writeFile } from 'node:fs/promises'

/** 从 jdecked/twemoji（CC-BY 4.0）下载 SVG 到 public/emoji，保证离线可用 */
const FILES = {
  // 通用装饰
  'star.svg': '1f31f',
  'lock.svg': '1f512',
  'trophy.svg': '1f3c6',
  'abc.svg': '1f520',
  // 动物
  'cat.svg': '1f408',
  'dog.svg': '1f436',
  'bird.svg': '1f426',
  'fish.svg': '1f41f',
  'duck.svg': '1f986',
  'rabbit.svg': '1f430',
  'tiger.svg': '1f42f',
  'monkey.svg': '1f435',
  'elephant.svg': '1f418',
  // 水果
  'apple.svg': '1f34e',
  'banana.svg': '1f34c',
  'orange.svg': '1f34a',
  'grape.svg': '1f347',
  'pear.svg': '1f350',
  'strawberry.svg': '1f353',
  'watermelon.svg': '1f349',
  // 颜色
  'red.svg': '1f534',
  'blue.svg': '1f535',
  'yellow.svg': '1f7e1',
  'green.svg': '1f7e2',
  'pink.svg': '1f496',
  'black.svg': '26ab',
  // 数字 1–6（keycap 序列；文件名不补前导零）
  'one.svg': '31-20e3',
  'two.svg': '32-20e3',
  'three.svg': '33-20e3',
  'four.svg': '34-20e3',
  'five.svg': '35-20e3',
  'six.svg': '36-20e3',
  // 身体
  'eye.svg': '1f441',
  'ear.svg': '1f442',
  'nose.svg': '1f443',
  'mouth.svg': '1f444',
  'hand.svg': '270b',
  'foot.svg': '1f9b6',
  // 家庭
  'baby.svg': '1f476',
  'boy.svg': '1f466',
  'girl.svg': '1f467',
  'man.svg': '1f468',
  'woman.svg': '1f469',
  // U3 拼读
  'pen.svg': '1f58a',
  'pig.svg': '1f437',
  'hot.svg': '1f975',
  'bus.svg': '1f68c',
  'sun.svg': '2600',
  'cup.svg': '1f964',
  'log.svg': '1fab5',
  'car.svg': '1f697',
  // U4 衣物
  'hat.svg': '1f3a9',
  'shirt.svg': '1f455',
  'pants.svg': '1f456',
  'shoes.svg': '1f45f',
  'socks.svg': '1f9e6',
  'coat.svg': '1f9e5',
  // U4 天气
  'rain.svg': '1f327',
  'snow.svg': '2744',
  'cloud.svg': '2601',
  'wind.svg': '1f4a8',
  'rainbow.svg': '1f308',
  // U4 交通
  'bike.svg': '1f6b2',
  'train.svg': '1f686',
  'plane.svg': '2708',
  'boat.svg': '26f5',
  // U4 学校
  'book.svg': '1f4d5',
  'pencil.svg': '270f',
  'bag.svg': '1f392',
  'ruler.svg': '1f4cf',
  'scissors.svg': '2702',
  // U5 sh
  'ship.svg': '1f6a2',
  'sheep.svg': '1f411',
  'shark.svg': '1f988',
  // U5 ch
  'chair.svg': '1fa91',
  'cheese.svg': '1f9c0',
  'chicken.svg': '1f414',
  'cherry.svg': '1f352',
  'chick.svg': '1f425',
  // U5 th
  'thumb.svg': '1f44d',
  'teeth.svg': '1f9b7',
  'earth.svg': '1f30d',
  // U5 ee
  'tree.svg': '1f333',
  'bee.svg': '1f41d',
  'seed.svg': '1f331',
  // U5 oa
  'goat.svg': '1f410',
  // U5 双音节
  'flower.svg': '1f338',
  'seashell.svg': '1f41a',
  'cheetah.svg': '1f406',
  'toothbrush.svg': '1faa5',
  // 家庭成员
  'family.svg': '1f46a',
  'grandma.svg': '1f475',
  'grandpa.svg': '1f474',
  // 我的家
  'house.svg': '1f3e0',
  'door.svg': '1f6aa',
  'window.svg': '1fa9f',
  'bed.svg': '1f6cf',
  'clock.svg': '1f550',
  'key.svg': '1f511',
  'lamp.svg': '1f4a1',
  // 生活用品
  'spoon.svg': '1f944',
  'fork.svg': '1f374',
  'plate.svg': '1f37d',
  'bowl.svg': '1f963',
  'soap.svg': '1f9fc',
  'towel.svg': '1f9fb',
  // 动作与心情
  'run.svg': '1f3c3',
  'jump.svg': '1f938',
  'walk.svg': '1f6b6',
  'sleep.svg': '1f634',
  'read.svg': '1f4d6',
  'play.svg': '26bd',
  'happy.svg': '1f600',
  'sad.svg': '1f622',
}
const BASE = 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@latest/assets/svg'

await mkdir('public/emoji', { recursive: true })
const failed = []
for (const [name, code] of Object.entries(FILES)) {
  const res = await fetch(`${BASE}/${code}.svg`)
  if (!res.ok) {
    // 单个素材失败不中断，最后汇总报错便于一次性修正码点
    failed.push(`${name}(${code}): HTTP ${res.status}`)
    continue
  }
  await writeFile(`public/emoji/${name}`, await res.text())
  console.log('已下载', name)
}
if (failed.length) {
  console.error('下载失败：', failed.join('; '))
  process.exitCode = 1
}
