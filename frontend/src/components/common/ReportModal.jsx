import { useState } from 'react'
import Modal from './Modal'
import Button from './Button'
import { Select, Textarea } from '../forms/Field'
import { platformApi } from '../../services/endpoints'
import { errorMessage } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import { REPORT_REASONS } from '../../utils/constants'

/** Lets any student flag content for the moderators. */
export default function ReportModal({ open, onClose, targetType, targetId }) {
  const toast = useToast()
  const [reason, setReason] = useState(REPORT_REASONS[0])
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await platformApi.report({ targetType, targetId, reason, details })
      toast.success('Thanks. A moderator will review this.')
      setDetails('')
      onClose()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Report this content"
      description="Reports go to campus moderators. The author is not told who reported."
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="report-form" loading={busy}>
            Submit report
          </Button>
        </>
      }
    >
      <form id="report-form" onSubmit={submit} className="space-y-4">
        <Select label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} options={REPORT_REASONS} />
        <Textarea label="Details" value={details} onChange={(e) => setDetails(e.target.value)} rows={3} maxLength={1000} hint="Optional" />
      </form>
    </Modal>
  )
}
