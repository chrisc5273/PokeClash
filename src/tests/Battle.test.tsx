/*import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import Battle from '../components/Battle'

// ---- Mock your hooks so Battle can mount deterministically ----
vi.mock('../hooks/usePokemonInfo', () => {
  // two simple mons with stats + matchups + abilities
  const makeMon = (name: string, sprite = 'data:image/png;base64,iVBORw0KGgo=') => ({
    name,
    sprites: { other: { ['official-artwork']: { front_default: sprite } } },
    types: [{ type: { name: 'electric' } }],
    stats: [
      { stat: { name: 'hp' }, base_stat: 60 },
      { stat: { name: 'attack' }, base_stat: 55 },
      { stat: { name: 'defense' }, base_stat: 40 },
      { stat: { name: 'special-attack' }, base_stat: 50 },
      { stat: { name: 'special-defense' }, base_stat: 50 },
      { stat: { name: 'speed' }, base_stat: 90 },
    ],
  })

  const matchups = {
    types: ['electric'],
    weaknesses: ['ground'],
    resistances: ['flying', 'steel', 'electric'],
    immunities: [],
  }

  return {
    usePokemonInfo: (idOrName: string) => {
      const isLeft = idOrName === '1' || idOrName === 'pikachu' || String(idOrName).endsWith('1')
      return {
        loading: false,
        error: null,
        pokemon: isLeft ? makeMon('pikachu') : makeMon('eevee'),
        matchups,
        abilities: ['static'],
        abilityUrlByName: (n: string) => `https://pokeapi.co/api/v2/ability/${n}`,
      }
    },
  }
})

vi.mock('../hooks/useAbility', () => {
  return {
    useAbilityDetails: () => ({
      openAbility: null,
      loadingAbility: false,
      abilityCache: {},
      openAbilityModal: vi.fn(),
      closeAbilityModal: vi.fn(),
    }),
  }
})

describe('<Battle />', () => {
  test('renders moves and allows taking a turn (log updates)', async () => {
    render(<Battle />)

    // Should render a command/moves area with move buttons
    const moveButtons = await screen.findAllByRole('button', { name: /quick strike|burst|guard break|static shock/i })
    expect(moveButtons.length).toBeGreaterThan(0)

    // Click the first available move
    await userEvent.click(moveButtons[0])

    // Battle log should show "used" after a move resolves
    const log = await screen.findByText(/used/i)
    expect(log).toBeInTheDocument()
  })

  test('random battle button is present', async () => {
    render(<Battle />)
    const reroll = await screen.findByRole('button', { name: /random battle/i })
    expect(reroll).toBeInTheDocument()
  })
})
*/