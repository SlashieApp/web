'use client'

import { Stack } from '@chakra-ui/react'
import { useEffect, useState } from 'react'

import { formatMessage } from '@/i18n/loadPageI11n'
import { useI11n } from '@/i18n/useI11n'
import { useDialogError } from '@/ui/Modal/useDialogError'
import { Button, Modal, ModalActions, ModalButton } from '@ui'

// From the context module, not the provider: the provider mounts this.
import { useTaskDetail } from '../../context/TaskDetailContext'
import { ON_THE_WAY_CHOICES } from '../../helpers/onTheWay'
import { orderCounterpart } from '../../helpers/taskDetailUtils'
import bag from '../../i11n.json'

/**
 * "How far away are you?" (FE-718, Ryan 23 Dec 2026): the booked worker has
 * set off. Each choice sends at once, so there is no green button: outlined
 * rows, and Not now. The customer gets a push and a line in the chat; no
 * location is asked for.
 *
 * Mounted once per task by the provider, like the invoice dialogs: the main
 * button, Help & actions and the Messages booking drawer open the same one.
 * It closes when the API says it can no longer be said: that is what a choice
 * that went through does, and so does one made on another device. A refusal is
 * said in the dialog and leaves it open.
 */
export function OnTheWayDialog() {
  const {
    task,
    myOrder,
    permissions,
    onTheWayOpen,
    setOnTheWayOpen,
    runOrderAction,
    orderActionPending,
  } = useTaskDetail()
  const t = useI11n(bag)
  // Which row was tapped, for its spinner.
  const [chosen, setChosen] = useState<number | null>(null)
  const failure = useDialogError(onTheWayOpen)
  const { canMarkOnTheWay } = permissions

  useEffect(() => {
    if (!canMarkOnTheWay) setOnTheWayOpen(false)
  }, [canMarkOnTheWay, setOnTheWayOpen])

  if (!task || !myOrder || !permissions.isOrderWorker) return null
  const { name } = orderCounterpart(task, myOrder, permissions.isOwner, t)
  const sending = orderActionPending === 'markOnTheWay'

  return (
    <Modal
      open={onTheWayOpen}
      onOpenChange={setOnTheWayOpen}
      size="sm"
      title={t.onTheWay.title}
      description={formatMessage(t.onTheWay.intro, { name })}
      error={failure.error}
      footer={
        <ModalActions>
          <ModalButton
            variant="secondary"
            onClick={() => setOnTheWayOpen(false)}
          >
            {t.onTheWay.notNow}
          </ModalButton>
        </ModalActions>
      }
    >
      <Stack gap="form.alternativesGap">
        {ON_THE_WAY_CHOICES.map((minutes) => (
          <Button
            key={minutes ?? 'longer'}
            variant="secondary"
            w="full"
            // The row of a choice in this library (`RadioButton`), without the
            // dot: nothing stays chosen, a tap sends.
            justifyContent="flex-start"
            px={3}
            borderRadius="md"
            borderColor="border.default"
            color="text.muted"
            fontSize="sm"
            // The outline stays while one is being sent.
            _disabled={{ color: 'text.subtle', borderColor: 'border.default' }}
            loading={sending && chosen === minutes}
            // Off from the first tap until the dialog is gone.
            disabled={orderActionPending !== null || !canMarkOnTheWay}
            onClick={() => {
              setChosen(minutes)
              void failure.run(() =>
                runOrderAction({ type: 'markOnTheWay', minutes }),
              )
            }}
          >
            {minutes === null
              ? t.onTheWay.longer
              : formatMessage(t.onTheWay.minutes, { minutes })}
          </Button>
        ))}
      </Stack>
    </Modal>
  )
}
