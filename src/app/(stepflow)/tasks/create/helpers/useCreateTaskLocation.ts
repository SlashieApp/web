'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { UseFormReturn } from 'react-hook-form'

import { mapboxReverseGeocode } from '@/utils/mapboxGeocode'

import type { CreateTaskFormFieldValues } from '../createTaskFormSchema'
import {
  type CreateTaskStartCentre,
  resolveCreateTaskStartCentre,
} from './createTaskStartCentre'
import { currentPosition } from './currentPosition'
import {
  type ExactAddress,
  formatExactAddress,
  isMapLabel,
  withPinAddress,
} from './exactAddress'
import {
  TASK_LOCATION_MISSING_ERROR,
  resolveSubmittedTaskLocation,
} from './resolveTaskLocation'

const UPDATE = { shouldValidate: true, shouldDirty: true } as const

const ADDRESS_FIELDS = [
  'addressLine1',
  'addressLine2',
  'city',
  'county',
  'postcode',
] as const satisfies readonly (keyof ExactAddress)[]

/**
 * The location step's map and address (FE-194, FE-70): the starting centre,
 * current location, the pin and its label, "Use {address}", and turning
 * the pin or the typed address into coordinates before leaving the step.
 * The map's own locate-me button moves the pin through
 * `onLocationLatChange`, or says it failed with `onLocateFailed` (FE-356).
 */
export function useCreateTaskLocation({
  form,
  accessToken,
  startCentre,
  /** A repost or a restored draft already has its place: don't ask for location. */
  skipGeolocation,
}: {
  form: Pick<
    UseFormReturn<CreateTaskFormFieldValues>,
    'setValue' | 'getValues' | 'setError' | 'clearErrors'
  >
  accessToken: string | undefined
  startCentre: CreateTaskStartCentre
  skipGeolocation: boolean
}) {
  const { setValue, getValues, setError, clearErrors } = form
  /**
   * True after a search, a pin drag, a `/search` or current-location start,
   * or a pin that came with the form. The London camera is never a choice.
   */
  const pinChosenRef = useRef(startCentre.source !== 'default')
  const [locateUnavailable, setLocateUnavailable] = useState(false)
  /**
   * The address at the pin, for "Use {address}". Kept apart from
   * `mapPlaceName`: after a search that holds the words the poster typed.
   * Empty while it is looked up.
   */
  const [pinAddress, setPinAddress] = useState('')

  const onMapPlaceNameChange = useCallback(
    (v: string) => setValue('mapPlaceName', v, UPDATE),
    [setValue],
  )

  const onLocationLatChange = useCallback(
    (v: string) => {
      pinChosenRef.current = true
      setLocateUnavailable(false)
      setValue('locationLat', v, UPDATE)
    },
    [setValue],
  )

  const onLocationLngChange = useCallback(
    (v: string) => setValue('locationLng', v, UPDATE),
    [setValue],
  )

  /**
   * Exact address from the pin (FE-209), copied only on tap so a later pin
   * move never overwrites what the poster typed.
   */
  const onUsePinAddress = useCallback(() => {
    const typed = getValues()
    const next = withPinAddress(typed, pinAddress)
    for (const field of ADDRESS_FIELDS) {
      if (next[field] !== typed[field]) setValue(field, next[field], UPDATE)
    }
  }, [getValues, pinAddress, setValue])

  /** Reverse geocode a label for the starting pin, keeping one the poster already has. */
  const labelPin = useCallback(
    (lat: number, lng: number) => {
      const token = accessToken?.trim()
      if (!token) return
      void mapboxReverseGeocode(lat, lng, token)
        .then((name) => {
          if (!name) return
          // The pin may have moved while this was looked up.
          const pin = getValues()
          if (Number(pin.locationLat).toFixed(6) !== lat.toFixed(6)) return
          if (Number(pin.locationLng).toFixed(6) !== lng.toFixed(6)) return
          setPinAddress(name)
          if (pin.mapPlaceName.trim()) return
          setValue('mapPlaceName', name, UPDATE)
        })
        .catch(() => undefined)
    },
    [accessToken, getValues, setValue],
  )

  const placePin = useCallback(
    (lat: number, lng: number) => {
      pinChosenRef.current = true
      setLocateUnavailable(false)
      setValue('locationLat', lat.toFixed(6), UPDATE)
      setValue('locationLng', lng.toFixed(6), UPDATE)
      labelPin(lat, lng)
    },
    [labelPin, setValue],
  )

  /**
   * A pin that came with the form (a restored draft, a copied task) counts as
   * chosen. Its field may hold search words, so its address is looked up
   * unless the field already has it.
   */
  const keepPin = useCallback(() => {
    const { locationLat, locationLng, mapPlaceName } = getValues()
    if (!locationLat || !locationLng) return
    pinChosenRef.current = true
    if (isMapLabel(mapPlaceName)) setPinAddress(mapPlaceName)
    else labelPin(Number(locationLat), Number(locationLng))
  }, [getValues, labelPin])

  /** Start over: no pin, and no address at it. */
  const forgetPin = useCallback(() => {
    pinChosenRef.current = startCentre.source !== 'default'
    setPinAddress('')
  }, [startCentre])

  // A `/search` centre is already the pin (it only needs a label). Otherwise
  // London shows at once and current location replaces it when it arrives,
  // unless the poster has already dragged, searched, or typed.
  useEffect(() => {
    if (startCentre.source !== 'default') {
      labelPin(startCentre.lat, startCentre.lng)
      return
    }
    if (skipGeolocation) {
      keepPin()
      return
    }
    let cancelled = false
    void currentPosition(false).then((geolocated) => {
      if (cancelled) return
      const touched =
        pinChosenRef.current || Boolean(getValues('mapPlaceName').trim())
      if (!geolocated) {
        if (!touched) setLocateUnavailable(true)
        return
      }
      if (touched) return
      const start = resolveCreateTaskStartCentre({ search: '', geolocated })
      if (start.source === 'geolocation') placePin(start.lat, start.lng)
    })
    return () => {
      cancelled = true
    }
  }, [getValues, keepPin, labelPin, placePin, skipGeolocation, startCentre])

  /** Locate-me couldn't tell where the poster is: the hint says so. */
  const onLocateFailed = useCallback(() => setLocateUnavailable(true), [])

  /**
   * Pin or typed address → coordinates. False (with an error) when it can't.
   * With no pin chosen, an address that is ready places it. Part of one never
   * does: half an address finds somewhere else, which would then count as
   * chosen.
   */
  const applyResolvedLocation = useCallback(
    async ({ addressReady }: { addressReady: boolean }): Promise<boolean> => {
      const values = getValues()
      const typedAddress = formatExactAddress(values)
      let resolved: Awaited<ReturnType<typeof resolveSubmittedTaskLocation>>
      try {
        resolved = await resolveSubmittedTaskLocation({
          streetAddress: addressReady ? typedAddress : '',
          mapPlaceName: values.mapPlaceName,
          locationLat: values.locationLat,
          locationLng: values.locationLng,
          pinChosen: pinChosenRef.current,
          accessToken,
        })
      } catch {
        setError('mapPlaceName', { message: 'mapUnavailable' })
        return false
      }
      if (!resolved.ok) {
        // The rest of a part-typed address will place the pin, so only the
        // address says what is missing.
        const waitsForAddress =
          typedAddress !== '' && resolved.error === TASK_LOCATION_MISSING_ERROR
        if (waitsForAddress) clearErrors('mapPlaceName')
        else setError('mapPlaceName', { message: resolved.error })
        return false
      }
      clearErrors(['mapPlaceName', 'locationLat', 'locationLng'])
      setLocateUnavailable(false)
      setValue('locationLat', String(resolved.location.lat), UPDATE)
      setValue('locationLng', String(resolved.location.lng), UPDATE)
      if (!values.mapPlaceName.trim()) {
        setValue('mapPlaceName', resolved.location.placeName, UPDATE)
      }
      // Placed just now: Back finds "Use {address}" with the pin's address.
      if (!pinChosenRef.current) keepPin()
      return true
    },
    [accessToken, clearErrors, getValues, keepPin, setError, setValue],
  )

  return {
    keepPin,
    forgetPin,
    pinAddress,
    onPinAddress: setPinAddress,
    locateUnavailable,
    onMapPlaceNameChange,
    onLocationLatChange,
    onLocationLngChange,
    onUsePinAddress,
    onLocateFailed,
    applyResolvedLocation,
  }
}
