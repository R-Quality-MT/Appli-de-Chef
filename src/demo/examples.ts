import {
  freshIngredient,
  freshMenu,
  freshRecipe,
  type Book,
  type Aisle,
  type Ingredient,
  type Unit,
} from '../domain/model'
export function examples(): Book {
  const ingredient = (name: string, aisle: Aisle, price: Ingredient['price']): Ingredient => ({
    ...freshIngredient(),
    name,
    aisle,
    price,
  })
  const bird = ingredient('Volaille', 'Boucherie', { amount: '12', qty: '1', unit: 'kg' })
  const nuts = ingredient('Noisettes', 'Épicerie', { amount: '3', qty: '150', unit: 'g' })
  const cream = ingredient('Crème', 'Crèmerie et œufs', { amount: '5', qty: '1', unit: 'l' })
  const fish = ingredient('Filet de truite', 'Poissonnerie', { amount: '21', qty: '1', unit: 'kg' })
  const lemon = ingredient('Citron', 'Fruits et légumes', { amount: '0,65', qty: '1', unit: 'pièce' })
  const pear = ingredient('Poires', 'Fruits et légumes', null)
  const part = (i: Ingredient, qty: string, unit: Unit) => ({ ingredient: i.id, qty, unit })
  const a = freshRecipe(),
    b = freshRecipe()
  return {
    ingredients: [bird, nuts, cream, fish, lemon, pear],
    recipes: [
      {
        ...a,
        name: 'Ballotine aux noisettes',
        profiles: ['Viande'],
        servings: 2,
        prep: 20,
        cook: 25,
        parts: [part(bird, '300', 'g'), part(nuts, '50', 'g')],
        steps: [
          'Concasser les noisettes et les répartir sur la volaille aplatie.',
          'Rouler, ficeler et cuire à cœur.',
        ],
      },
      {
        ...b,
        name: 'Crème aux noisettes',
        profiles: ['Végé'],
        category: 'Dessert',
        servings: 8,
        prep: 15,
        parts: [part(nuts, '0,2', 'kg'), part(cream, '40', 'cl')],
        steps: [
          'Torréfier les noisettes et les mixer finement.',
          'Incorporer à la crème fouettée. Réserver au frais.',
        ],
      },
      {
        ...freshRecipe(),
        name: 'Truite en papillote au citron',
        profiles: ['Poisson'],
        prep: 10,
        cook: 15,
        parts: [part(fish, '600', 'g'), part(lemon, '1', 'pièce')],
      },
      {
        ...freshRecipe(),
        name: 'Poires rôties à la crème',
        profiles: ['Végé'],
        category: 'Dessert',
        parts: [part(pear, '4', 'pièce'), part(cream, '15', 'cl')],
      },
    ],
    menus: [
      {
        ...freshMenu(),
        name: 'Réveillon de Noël',
        description: 'Un dîner de fête en famille',
        date: new Date().getFullYear() + '-12-24',
        budget: '15',
        dishes: [
          { recipe: a.id, portions: null },
          { recipe: b.id, portions: 6 },
        ],
      },
    ],
    lists: [],
    items: [],
  }
}
