import * as T from 'three'
import { kit } from './world-kit.js'
import { ground } from './world-ground.js'
import { architecture } from './world-buildings.js'
import { details } from './world-details.js'
import { streetScene } from './world-street.js'
import { northScene } from './world-north.js'

export function createWorld(scene) {
  const group = new T.Group()
  group.name = '开元校区'
  scene.add(group)
  const builder = kit(group)
  ground(builder)
  architecture(builder)
  northScene(builder)
  details(builder)
  streetScene(builder)
  const update = builder.finish()
  return { group, update }
}
