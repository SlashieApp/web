'use client'

import { Box, Grid, Stack } from '@chakra-ui/react'
import type { ReactNode, Ref } from 'react'

import { READABLE_COLUMN_MAX_W } from '@/theme/pageContainer'

import { PageContainer } from '../PageContainer'
import { StickyHeader, type StickyHeaderProps } from '../StickyHeader'

type PageLayoutBase = Pick<
  StickyHeaderProps,
  | 'title'
  | 'eyebrow'
  | 'description'
  | 'sections'
  | 'onBack'
  | 'backAriaLabel'
  | 'option'
  | 'titleMaxLines'
  | 'tone'
>

type PageLayoutContent = {
  /** Between the header and the body (hero, notices); in the column on a `column` page. */
  afterHeader?: ReactNode
  /** The body. A page with nothing under its header (an unavailable page) leaves it out. */
  children?: ReactNode
}

/**
 * The width of the body, and the rail only a wide page may have (R3: a single
 * column has no rail; R4: a wide page fills the container, with an optional
 * rail).
 */
type PageLayoutWidth =
  | {
      /**
       * One readable column of 45rem (720px), LEFT-aligned on the logo line
       * (R3): Account, Billing, settings-style pages, single-column flows.
       */
      width?: 'column'
      sidebar?: never
    }
  | {
      /**
       * The full container, logo line to menu line, with an optional rail
       * (R4): Profile, My tasks, lists.
       */
      width: 'wide'
      /** Rail beside the body from lg; stacks under it on phones. */
      sidebar?: ReactNode
    }

export type PageLayoutBodyProps = PageLayoutContent &
  PageLayoutWidth & { rootRef?: Ref<HTMLDivElement> }

export type PageLayoutProps = PageLayoutBase &
  PageLayoutContent &
  PageLayoutWidth

/**
 * What goes under a page header: one readable column (R3), or the container
 * with an optional rail (R4). `PageLayout` draws it under its own header; a
 * page whose header belongs to its layout (the settings home's sections)
 * draws only this.
 */
export function PageLayoutBody({
  width = 'column',
  afterHeader,
  sidebar,
  rootRef,
  children,
}: PageLayoutBodyProps) {
  return (
    <Box
      ref={rootRef}
      data-page-layout-column={width === 'column' ? '' : undefined}
      w="full"
      maxW={width === 'column' ? READABLE_COLUMN_MAX_W : undefined}
      minW={0}
    >
      <Stack gap={{ base: 4, md: 5 }}>
        {afterHeader}
        {sidebar ? (
          <Grid
            templateColumns={{
              base: '1fr',
              lg: 'minmax(0, 1.85fr) minmax(280px, 1fr)',
            }}
            gap={6}
            alignItems="start"
          >
            <Stack gap={4} minW={0}>
              {children}
            </Stack>
            <Stack gap={4} minW={0}>
              {sidebar}
            </Stack>
          </Grid>
        ) : (
          <Stack gap={4} minW={0}>
            {children}
          </Stack>
        )}
      </Stack>
    </Box>
  )
}

/**
 * The page layout rule as one component. Inside the page container (R1):
 *
 * 1. the page header (`StickyHeader`: Back, the title as the h1, a
 *    description) starts on the logo line and spans the container at every
 *    width (R2), whatever the body below it is;
 * 2. then the body, either one readable column (`width="column"`, 45rem,
 *    left-aligned on the same line, R3) or the full container with an
 *    optional rail on the right from lg (`width="wide"`, R4).
 *
 * It brings its own {@link PageContainer}: do not wrap it in one (the gutters
 * would double). Pages whose content is not a plain column (a map, a band)
 * compose `PageContainer` / `PageBleed` and `StickyHeader` themselves.
 */
export function PageLayout({
  title,
  eyebrow,
  description,
  sections,
  onBack,
  backAriaLabel,
  option,
  titleMaxLines,
  tone,
  ...body
}: PageLayoutProps) {
  return (
    <PageContainer flex="1">
      <StickyHeader
        title={title}
        eyebrow={eyebrow}
        description={description}
        sections={sections}
        onBack={onBack}
        backAriaLabel={backAriaLabel}
        option={option}
        titleMaxLines={titleMaxLines}
        tone={tone}
      >
        <PageLayoutBody {...body} />
      </StickyHeader>
    </PageContainer>
  )
}
