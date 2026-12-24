'use client'

/// <reference types="react/canary" />
import * as React from 'react'

type ViewTransitionProps = {
  children?: React.ReactNode
  name?: string
  share?: string
  default?: string
  enter?: string
  exit?: string
  update?: string
}

function Passthrough({ children }: { children?: React.ReactNode }) {
  return children
}

type ReactWithViewTransition = typeof React & {
  ViewTransition?: React.ComponentType<ViewTransitionProps>
}

const ReactViewTransition = (React as ReactWithViewTransition).ViewTransition

/**
 * One import boundary for React's ViewTransition.
 *
 * React exports the component from 19.3 on, so Next, Storybook and Vitest all
 * get the real one. An older `react` has none, and then the children are drawn
 * as they are: rendering an undefined element type would crash the page.
 */
export const ViewTransition: React.ComponentType<ViewTransitionProps> =
  ReactViewTransition ?? Passthrough
