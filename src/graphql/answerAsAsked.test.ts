import { parse } from 'graphql'
import { describe, expect, it } from 'vitest'

import { answerAsAsked } from './answerAsAsked.testing'

describe('a sample answer, as the API would send it', () => {
  it('has what the query asks for, and nothing else', () => {
    const query = parse('{ me { name jobs: orders { id } worker { bio } } }')
    const sample = {
      me: {
        id: 'u1',
        name: 'Sam',
        jobs: [{ id: 'o1', price: 5 }],
        worker: null,
      },
    }
    expect(answerAsAsked(query, sample)).toEqual({
      me: { name: 'Sam', jobs: [{ id: 'o1' }], worker: null },
    })
  })

  it('joins what its fragments ask for of the same thing', () => {
    const query = parse(`
      query { task { ...Card place { town } ... on Task { status } } }
      fragment Card on Task { place { lat } }
    `)
    const place = { town: 'Bushey', lat: 51.6, address: '1 Example Street' }
    expect(
      answerAsAsked(query, { task: { id: 't1', place, status: 'OPEN' } }),
    ).toEqual({
      task: { place: { town: 'Bushey', lat: 51.6 }, status: 'OPEN' },
    })
  })
})
