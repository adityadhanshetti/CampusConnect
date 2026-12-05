import { useEffect, useState } from 'react'
import Modal from '../common/Modal'
import Button from '../common/Button'
import { Input, Textarea } from '../forms/Field'
import TagInput from '../forms/TagInput'
import { requestsApi } from '../../services/endpoints'
import { errorMessage, fieldErrors } from '../../services/api'
import { useToast } from '../../context/ToastContext'
import { SKILL_SUGGESTIONS } from '../../utils/constants'

/**
 * Sends a collaboration request to `student`. When `helpRequest` is given the request is tied to that post,
 * otherwise the sender names the project themselves.
 */
export default function SendRequestModal({ open, onClose, student, helpRequest, defaultSkills = [], onSent }) {
  const toast = useToast()
  const [message, setMessage] = useState('')
  const [skills, setSkills] = useState([])
  const [projectTitle, setProjectTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (open) {
      setMessage('')
      setSkills(defaultSkills)
      setProjectTitle('')
      setErrors({})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, student?.id])

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErrors({})
    try {
      await requestsApi.send({
        receiverId: student.id,
        helpRequestId: helpRequest?.id,
        projectTitle: helpRequest ? undefined : projectTitle || undefined,
        message,
        skills,
      })
      toast.success(`Request sent to ${student.fullName}`)
      onSent?.()
      onClose()
    } catch (err) {
      setErrors(fieldErrors(err))
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (!student) return null
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Collaborate with ${student.fullName}`}
      description={helpRequest ? `About: ${helpRequest.title}` : 'Tell them what you would like to work on together.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="send-request-form" loading={busy}>
            Send request
          </Button>
        </>
      }
    >
      <form id="send-request-form" onSubmit={submit} className="space-y-4">
        {!helpRequest && (
          <Input label="Project name" value={projectTitle} onChange={(e) => setProjectTitle(e.target.value)} placeholder="Optional, shown as the workspace title" maxLength={120} />
        )}
        <Textarea
          label="Message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          error={errors.message}
          placeholder="Say how you can help, or what you need from them"
          rows={5}
          maxLength={1000}
          required
        />
        <TagInput label="Relevant skills" value={skills} onChange={setSkills} suggestions={SKILL_SUGGESTIONS} hint="Optional. Skills you bring to this collaboration." />
      </form>
    </Modal>
  )
}
