import { useState } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Button from './common/Button'
import MatchMeter from './common/MatchMeter'
import Pagination from './common/Pagination'
import { EmptyState, ErrorState } from './common/States'
import TagInput from './forms/TagInput'

afterEach(cleanup)

function Harness({ initial = [] }) {
  const [tags, setTags] = useState(initial)
  return <TagInput label="Skills" value={tags} onChange={setTags} />
}

describe('TagInput', () => {
  it('adds a tag on Enter, ignores duplicates, and removes the last tag on Backspace', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const input = screen.getByLabelText('Skills')
    await user.type(input, 'React{Enter}')
    await user.type(input, 'react{Enter}')
    await user.type(input, 'Java,')
    expect(screen.getAllByText(/^(React|Java)$/)).toHaveLength(2)
    await user.type(input, '{Backspace}')
    expect(screen.queryByText('Java')).toBeNull()
    expect(screen.getByText('React')).toBeTruthy()
  })
})

describe('Button', () => {
  it('is disabled and does not fire while loading', async () => {
    const onClick = vi.fn()
    render(<Button loading onClick={onClick}>Save</Button>)
    const btn = screen.getByRole('button', { name: /save/i })
    expect(btn.disabled).toBe(true)
    await userEvent.click(btn)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('renders a link when given a destination', () => {
    render(<MemoryRouter><Button to="/explore">Explore</Button></MemoryRouter>)
    expect(screen.getByRole('link', { name: 'Explore' }).getAttribute('href')).toBe('/explore')
  })
})

describe('MatchMeter', () => {
  it('shows the score and explains it with the real breakdown', () => {
    render(<MatchMeter score={72} breakdown={{ skills: 40, interests: 12, category: 0, experience: 20 }} />)
    expect(screen.getByText('72%')).toBeTruthy()
    const bar = screen.getByRole('img')
    expect(bar.getAttribute('aria-label')).toContain('skills 40')
    expect(bar.getAttribute('aria-label')).not.toContain('category')
  })
})

describe('Pagination', () => {
  it('hides for a single page and moves between pages', async () => {
    const onChange = vi.fn()
    const { container, rerender } = render(<Pagination page={0} totalPages={1} onChange={onChange} />)
    expect(container.firstChild).toBeNull()
    rerender(<Pagination page={0} totalPages={3} totalItems={25} onChange={onChange} />)
    expect(screen.getByRole('button', { name: /previous/i }).disabled).toBe(true)
    await userEvent.click(screen.getByRole('button', { name: /next/i }))
    expect(onChange).toHaveBeenCalledWith(1)
  })
})

describe('states', () => {
  it('offers a retry on errors and an action on empty lists', async () => {
    const retry = vi.fn()
    render(
      <>
        <ErrorState message="Cannot reach the server" onRetry={retry} />
        <EmptyState title="Nothing here" action={<button>Add one</button>} />
      </>,
    )
    await userEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(retry).toHaveBeenCalled()
    expect(screen.getByText('Cannot reach the server')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Add one' })).toBeTruthy()
  })
})
