// Everything a player can put on: what it is called, what it costs, or which level or how many challenges bring it. Nothing here changes a single point.
const BOW = ['#f53b4c', '#ff921c', '#ffd52b', '#4fd04f', '#38a6f0', '#a56bea'];

export const SLOTS = { blade: 'Blade trails', crown: 'Crowns', juice: 'Juice effects', skin: 'Fruit skins', frame: 'Camera frames', back: 'Backgrounds', paper: 'Receipts' };
export const GOODS = {
  /** colors: the bands of the stroke that follows the finger. */
  blade: [
    { id: 'white', name: 'White slash', free: true, colors: ['#ffffff'] }, { id: 'golden', name: 'Golden Blade Trail', level: 5, colors: ['#ffc21c'] },
    { id: 'berry', name: 'Strawberry', price: 60, colors: ['#ff5a6b'] }, { id: 'lime', name: 'Lime', price: 60, colors: ['#a8f04f'] }, { id: 'ice', name: 'Ice', price: 90, colors: ['#8adfff'] },
    { id: 'candy', name: 'Candy cane', price: 160, colors: ['#f53b4c', '#ffffff', '#f53b4c', '#ffffff', '#f53b4c'] }, { id: 'melon', name: 'Watermelon', price: 160, colors: ['#1faa40', '#d8f58c', '#f53b4c'] },
    { id: 'rainbow', name: 'Rainbow', price: 320, colors: BOW }, { id: 'ultimate', name: 'Ultimate blade', level: 100, colors: ['#ffc21c', '#ffffff', '#ffc21c'] },
  ],
  /** colors: gold, its lines, leaves, dark leaves. Every crown of the streak is drawn with them. */
  crown: [
    { id: 'classic', name: 'Pineapple', free: true, colors: ['#ffc21c', '#d98a00', '#1fbf3a', '#0c7d2c'] }, { id: 'royal', name: 'Royal Pineapple Crown', level: 10, colors: ['#ffc21c', '#d98a00', '#a56bea', '#6f35b8'] },
    { id: 'berry', name: 'Berry', price: 120, colors: ['#ff8590', '#d8213f', '#1fbf3a', '#0c7d2c'] }, { id: 'sunset', name: 'Sunset', price: 120, colors: ['#ff921c', '#c4560a', '#f53b4c', '#b51d33'] },
    { id: 'silver', name: 'Silver', price: 200, colors: ['#e3e6ee', '#9aa2b5', '#38a6f0', '#2170ad'] }, { id: 'diamond', name: 'Diamond Crown', level: 30, colors: ['#8adfff', '#2f9ed1', '#dff6ff', '#6fd3f7'] },
  ],
  /** colors: what mixes into the juice. shape: which little things fly out (see fx.js). */
  juice: [
    { id: 'plain', name: 'Just juice', free: true }, { id: 'stars', name: 'Stars', price: 100, colors: ['#ffd52b', '#ffffff'], shape: 'star' }, { id: 'hearts', name: 'Hearts', price: 100, colors: ['#ff5a6b', '#ffb3c0'], shape: 'heart' },
    { id: 'bubbles', name: 'Bubbles', price: 140, colors: ['#bfeeff', '#ffffff'], shape: 'ring' }, { id: 'rainbow', name: 'Rainbow Fruit Effects', level: 15, colors: BOW, shape: 'drop' },
  ],
  skin: [
    { id: 'plain', name: 'Just fruit', free: true }, { id: 'sleepy', name: 'Sleepy', price: 80 }, { id: 'shades', name: 'Sunglasses', price: 120 }, { id: 'tash', name: 'Moustache', price: 120 },
    { id: 'party', name: 'Party hats', price: 160 }, { id: 'pirate', name: 'Pirates', price: 160 }, { id: 'royals', name: 'Tiny crowns', dares: 9 },
  ],
  frame: [
    { id: 'none', name: 'No frame', free: true }, { id: 'stars', name: 'Stars', price: 80 }, { id: 'leaves', name: 'Leaves', price: 100 }, { id: 'fruit', name: 'Fruit salad', price: 140 }, { id: 'hearts', name: 'Hearts', price: 100 }, { id: 'bunting', name: 'Party flags', dares: 3 },
  ],
  back: [
    { id: 'none', name: 'Just my room', free: true }, { id: 'garden', name: 'Garden', price: 120 }, { id: 'beach', name: 'Beach', price: 150 }, { id: 'night', name: 'Night sky', price: 150 }, { id: 'market', name: 'Market Legend Theme', level: 20 }, { id: 'stand', name: 'Legendary Fruit Stand', level: 50 },
  ],
  /** colors: paper, writing, title and total. */
  paper: [
    { id: 'white', name: 'Plain', free: true, colors: ['#ffffff', '#17131a', '#f53b4c'] }, { id: 'pink', name: 'Strawberry milk', price: 50, colors: ['#ffc9d4', '#17131a', '#c21f35'] }, { id: 'mint', name: 'Mint', price: 50, colors: ['#c9f5d2', '#17131a', '#0c7d2c'] },
    { id: 'lemon', name: 'Lemon', price: 50, colors: ['#fff0a3', '#17131a', '#c21f35'] }, { id: 'night', name: 'Midnight', price: 90, colors: ['#17131a', '#ffffff', '#ffd52b'] }, { id: 'gold', name: 'Golden ticket', dares: 20, colors: ['#ffc21c', '#17131a', '#a81428'] },
  ],
};
