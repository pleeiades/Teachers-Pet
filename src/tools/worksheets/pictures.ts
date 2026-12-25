import { MAX_PICTURES, MAX_WORD, type NamedPicture } from './model.ts'

/** Adds pictures to the keypad's list. One that's already there is left alone, and any past the limit are dropped. */
export function addPictures(list: NamedPicture[], added: NamedPicture[]): NamedPicture[] {
  const all = [...list]
  for (const { name, picture } of added) {
    if (all.some((each) => each.picture.image === picture.image)) continue
    all.push({ name: name.trim().slice(0, MAX_WORD) || ownName(all), picture })
  }
  return all.slice(0, MAX_PICTURES)
}

/** The teacher's own pictures have no name, but a screen reader still needs to tell them apart. */
function ownName(list: NamedPicture[]): string {
  let number = 1
  while (list.some((each) => each.name === `My picture ${number}`)) number += 1
  return `My picture ${number}`
}
