'use client'

import { HStack, Stack, Text } from '@chakra-ui/react'

import { useLocale } from '@/i18n/LocaleProvider'
import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import {
  Badge,
  FormField,
  FormStack,
  Input,
  RadioButtonGroup,
  formControlRootProps,
} from '@ui'

import { useWorkerSetup } from '../../../context/WorkerSetupProvider'
import { chosenRightToWorkMethod } from '../../../helpers/workerSetupChecks'
import { workerSetupErrorText } from '../../../helpers/workerSetupValidation'
import bag from '../../../i11n.json'
import {
  IDENTITY_CHECK_VIEWS,
  RIGHT_TO_WORK_VIEWS,
  TAX_DETAILS_VIEWS,
  type WorkerSetupCheckView,
  getIdentityCheckView,
  getRightToWorkCopy,
  getRightToWorkView,
  getTaxDetailsView,
  passportOffered,
} from '../../../views'

/** Where a check stands: a pill, a line of plain words, and whether it is needed yet. */
function CheckStatus({
  view,
  copy,
}: {
  view: WorkerSetupCheckView
  copy: { badge: string; body: string }
}) {
  const t = useI11n(bag)
  const { checkSettings } = useWorkerSetup()
  return (
    <Stack gap="form.labelToControl">
      <HStack>
        <Badge variant={view.tone}>{copy.badge}</Badge>
      </HStack>
      <Text fontSize="sm" color="text.default" lineHeight="tall">
        {copy.body}
      </Text>
      {view.tone === 'success' ? null : (
        <Text fontSize="sm" color="text.muted" lineHeight="tall">
          {checkSettings.gateEnabled
            ? t.checks.requiredNote
            : t.checks.optionalNote}
        </Text>
      )}
    </Stack>
  )
}

/** "4 March 2027", in the reader's language. */
function useLongDate() {
  const locale = useLocale()
  return (iso: string) =>
    new Date(iso).toLocaleDateString(locale === 'zh-hk' ? 'zh-HK' : 'en-GB', {
      dateStyle: 'long',
    })
}

function Note({ children }: { children: string }) {
  return (
    <Text fontSize="sm" color="text.muted" lineHeight="tall">
      {children}
    </Text>
  )
}

/** The ID check: a status only, until a provider is connected (BE-160). */
export function IdentityCheckSection() {
  const t = useI11n(bag).checks.identity
  const { verification, checkSettings } = useWorkerSetup()
  const name = getIdentityCheckView({
    status: verification?.identity.status,
    providerAvailable: checkSettings.identityProviderAvailable,
  })
  return <CheckStatus view={IDENTITY_CHECK_VIEWS[name]} copy={t.states[name]} />
}

/**
 * Right to work: where its check stands, and the ways to show it: a share code
 * or, while the API offers it, a manual check of a British or Irish passport
 * (BE-174). No photo or copy of the passport is ever asked for.
 */
export function RightToWorkCheckSection() {
  const all = useI11n(bag)
  const t = all.checks.rightToWork
  const { verification, form, patchForm, fieldErrors } = useWorkerSetup()
  const longDate = useLongDate()
  const check = verification?.rightToWork
  const name = getRightToWorkView(check)
  const view = RIGHT_TO_WORK_VIEWS[name]
  const code = check?.renewalShareCode ?? check?.shareCode
  const offered = passportOffered(check)
  const passport = chosenRightToWorkMethod(form, check) === 'MANUAL_PASSPORT'
  return (
    <FormStack>
      <CheckStatus view={view} copy={getRightToWorkCopy(t, name, offered)} />
      {view.expiry && check?.expiresAt ? (
        <Note>
          {formatMessage(t.expires, {
            date: longDate(String(check.expiresAt)),
          })}
        </Note>
      ) : null}
      {view.onFile && code ? (
        <Note>
          {formatMessage(check?.renewalShareCode ? t.renewalOnFile : t.onFile, {
            code,
          })}
        </Note>
      ) : null}
      {view.form && offered ? (
        <RadioButtonGroup
          label={t.method}
          value={form.rightToWorkMethod}
          options={[
            { value: 'SHARE_CODE', label: t.SHARE_CODE },
            { value: 'MANUAL_PASSPORT', label: t.MANUAL_PASSPORT },
          ]}
          onChange={(rightToWorkMethod) => patchForm({ rightToWorkMethod })}
          columns={1}
        />
      ) : null}
      {view.form && !passport ? (
        <FormField
          label={view.onFile || view.expiry ? t.newShareCode : t.shareCode}
          helperText={t.shareCodeHelper}
          errorText={workerSetupErrorText(all.errors, fieldErrors.shareCode)}
          maxW={{ md: '320px' }}
        >
          <Input
            value={form.shareCode}
            onChange={(e) => patchForm({ shareCode: e.target.value })}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            rootProps={formControlRootProps}
          />
        </FormField>
      ) : null}
      {view.passportNote && passport ? <Note>{t.passportNote}</Note> : null}
      {view.form && !offered ? <Note>{t.passportNotOpen}</Note> : null}
    </FormStack>
  )
}

/** Tax details: an NI number or a UTR. The number on file is never shown. */
export function TaxDetailsCheckSection() {
  const all = useI11n(bag)
  const t = all.checks.taxDetails
  const { verification, form, patchForm, fieldErrors } = useWorkerSetup()
  const check = verification?.taxDetails
  const name = getTaxDetailsView(check)
  const view = TAX_DETAILS_VIEWS[name]
  const utr = form.taxKind === 'UTR'
  return (
    <FormStack>
      <CheckStatus view={view} copy={t.states[name]} />
      {view.onFile && check?.kind ? (
        <Note>{formatMessage(t.onFile, { kind: t[check.kind] })}</Note>
      ) : null}
      <RadioButtonGroup
        label={t.kind}
        value={form.taxKind}
        options={[
          { value: 'NI_NUMBER', label: t.NI_NUMBER },
          { value: 'UTR', label: t.UTR },
        ]}
        onChange={(value) =>
          patchForm({ taxKind: value as typeof form.taxKind, taxValue: '' })
        }
        columns={{ base: 1, sm: 2 }}
      />
      <FormField
        label={utr ? t.utr : t.niNumber}
        helperText={utr ? t.utrHelper : t.niNumberHelper}
        errorText={workerSetupErrorText(all.errors, fieldErrors.taxValue)}
        maxW={{ md: '320px' }}
      >
        <Input
          value={form.taxValue}
          onChange={(e) => patchForm({ taxValue: e.target.value })}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          inputMode={utr ? 'numeric' : 'text'}
          rootProps={formControlRootProps}
        />
      </FormField>
      <Note>{t.dateOfBirthNote}</Note>
    </FormStack>
  )
}
