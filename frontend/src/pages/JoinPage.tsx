import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { ApiError } from '../api/client'
import { previewJoinLink } from '../api/joinLink'
import { useAuth } from '../auth/AuthProvider'
import { cabinetPath } from '../auth/guards'
import { readToken } from '../auth/linkToken'
import { passwordHints, passwordProblem } from '../passwordRules'
import { defaultTimeZone, timeZoneOptions } from '../timeZones'
import { Button } from '../ui/Button'
import { ErrorWithRetry } from '../ui/ErrorWithRetry'
import { Form } from '../ui/Form'
import { LanguageSelect } from '../ui/LanguageSelect'
import { Page } from '../ui/Page'
import { PasswordInput } from '../ui/PasswordInput'
import { Select } from '../ui/Select'
import { StatusMessage } from '../ui/StatusMessage'
import { Text } from '../ui/Text'
import { TextInput } from '../ui/TextInput'
import { TextLink } from '../ui/TextLink'
import { Title } from '../ui/Title'
import { useFieldErrors } from '../ui/useFieldErrors'
import { useSubmit } from './useSubmit'

// What the link check found. The check starts when the auth status is known.
type Check =
  | { kind: 'checking' }
  | { kind: 'invalid' }
  | { kind: 'failed'; message: string }
  | { kind: 'ready'; teacher: string }

// The public join page. It keeps the token in the address bar, so a reload asks again.
export function JoinPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { state, joinWithLink, retry } = useAuth()
  const [token] = useState(readToken)
  const [check, setCheck] = useState<Check>({ kind: 'checking' })
  const [attempt, setAttempt] = useState(0)
  // The teacher's name once a join has started, set before the request is sent, so the
  // user change that follows the answer neither shows another view nor asks for a second
  // preview. It lives in this page's memory only.
  const [joined, setJoined] = useState<string>()
  const navigated = useRef(false)

  // Ask for the link's teacher once the session check is over and nobody is signed in.
  useEffect(() => {
    if (token === undefined || state.status !== 'anonymous') {
      return
    }
    const controller = new AbortController()
    previewJoinLink(token, controller.signal).then(
      ({ teacherName }) => {
        if (!controller.signal.aborted) {
          setCheck({ kind: 'ready', teacher: teacherName })
        }
      },
      (failure: unknown) => {
        if (controller.signal.aborted) {
          return
        }
        if (failure instanceof ApiError && failure.status === 410) {
          setCheck({ kind: 'invalid' })
        } else {
          setCheck({
            kind: 'failed',
            message:
              failure instanceof ApiError
                ? failure.message
                : t('errors.generic'),
          })
        }
      },
    )
    return () => controller.abort()
  }, [token, state.status, attempt, t])

  // A finished join, also after the retry of a failed session load: open the cabinet.
  useEffect(() => {
    if (state.status === 'user' && joined !== undefined && !navigated.current) {
      navigated.current = true
      void navigate('/student', {
        replace: true,
        state: { joined },
      })
    }
  }, [state, joined, navigate])

  function retryCheck() {
    setCheck({ kind: 'checking' })
    setAttempt((value) => value + 1)
  }

  function body(): ReactNode {
    if (state.status === 'loading') {
      return <Text>{t('ui.loading')}</Text>
    }
    if (state.status === 'error') {
      return <ErrorWithRetry message={t('startup.error')} onRetry={retry} />
    }
    if (state.status === 'user' && joined !== undefined) {
      // The join is done and the cabinet is opening: no other view in between.
      return <Text>{t('ui.loading')}</Text>
    }
    // The token comes before the role: the same message for every role.
    if (token === undefined) {
      return (
        <>
          <StatusMessage tone="danger">
            {t('join.linkIncomplete')}
          </StatusMessage>
          <SignInLink />
        </>
      )
    }
    if (state.status === 'user') {
      // The signed-in views of the page.
      return null
    }
    switch (check.kind) {
      case 'checking':
        return <Text>{t('ui.loading')}</Text>
      case 'invalid':
        return (
          <>
            <StatusMessage tone="danger">
              {t('errors.LINK_INVALID')}
            </StatusMessage>
            <SignInLink />
          </>
        )
      case 'failed':
        return (
          <ErrorWithRetry
            message={check.message}
            onRetry={retryCheck}
            retryVariant="secondary"
          />
        )
      case 'ready':
        return (
          <JoinForm
            token={token}
            teacher={check.teacher}
            onJoin={setJoined}
            onInvalid={() => setCheck({ kind: 'invalid' })}
            joinWithLink={joinWithLink}
          />
        )
    }
  }

  return (
    <Page layout="form">
      <Title tabIndex={-1}>{t('join.title')}</Title>
      {body()}
    </Page>
  )
}

function SignInLink() {
  const { t } = useTranslation()
  const { state } = useAuth()
  return (
    <Text>
      {state.status === 'user' ? (
        <TextLink to={cabinetPath[state.user.role]}>
          {t('join.cabinet')}
        </TextLink>
      ) : (
        <TextLink to="/login">{t('join.signIn')}</TextLink>
      )}
    </Text>
  )
}

type JoinFormProps = {
  token: string
  teacher: string
  onJoin: (teacher: string) => void
  onInvalid: () => void
  joinWithLink: ReturnType<typeof useAuth>['joinWithLink']
}

function JoinForm({
  token,
  teacher,
  onJoin,
  onInvalid,
  joinWithLink,
}: JoinFormProps) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [timeZone, setTimeZone] = useState(defaultTimeZone)
  const [nativeLanguage, setNativeLanguage] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [zones] = useState(timeZoneOptions)
  const [emailTaken, setEmailTaken] = useState(false)
  const bannerId = useId()
  const nameRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const timeZoneRef = useRef<HTMLSelectElement>(null)
  const languageRef = useRef<HTMLSelectElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const confirmRef = useRef<HTMLInputElement>(null)
  const fieldErrors = useFieldErrors([
    { key: 'name', backend: 'name', ref: nameRef },
    { key: 'email', backend: 'email', ref: emailRef },
    { key: 'timeZone', backend: 'timeZone', ref: timeZoneRef },
    { key: 'nativeLanguage', backend: 'nativeLanguage', ref: languageRef },
    { key: 'password', backend: 'password', ref: passwordRef },
  ])
  const { errors } = fieldErrors
  const { error, submitting, inFlight, run } = useSubmit()
  const hints = passwordHints(password, confirm)

  // An email that has an account is a banner, not a field message: focus goes to the field
  // once the request has ended and the fields can take it.
  useEffect(() => {
    if (emailTaken && !submitting) {
      emailRef.current?.focus()
    }
  }, [emailTaken, submitting])

  function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (inFlight.current) {
      return
    }
    setEmailTaken(false)
    fieldErrors.clearAll()
    if (nativeLanguage === '') {
      fieldErrors.show({ nativeLanguage: t('languages.required') })
      return
    }
    if (passwordProblem(password, confirm)) {
      // The hint is the message: focusing its field makes assistive technology read it.
      ;(hints.password ? passwordRef : confirmRef).current?.focus()
      return
    }
    onJoin(teacher)
    void run(
      async () => {
        await joinWithLink(token, {
          name,
          email,
          timeZone,
          nativeLanguage,
          password,
        })
      },
      (failure) => {
        if (!(failure instanceof ApiError)) {
          return false
        }
        if (failure.status === 410) {
          onInvalid()
          return true
        }
        if (failure.code === 'EMAIL_TAKEN') {
          setEmailTaken(true)
          return true
        }
        return fieldErrors.place(failure)
      },
    )
  }

  return (
    <>
      <Text wrap>{t('join.intro', { teacher })}</Text>
      <Form onSubmit={onSubmit}>
        <TextInput
          label={t('join.name')}
          autoComplete="name"
          required
          inputRef={nameRef}
          error={errors.name}
          value={name}
          onChange={(value) => {
            setName(value)
            fieldErrors.clear('name')
          }}
        />
        <TextInput
          label={t('join.email')}
          type="email"
          autoComplete="email"
          spellCheck={false}
          required
          inputRef={emailRef}
          error={errors.email}
          invalid={emailTaken}
          describedBy={emailTaken ? bannerId : undefined}
          value={email}
          onChange={(value) => {
            setEmail(value)
            fieldErrors.clear('email')
          }}
        />
        <Select
          label={t('join.timeZone')}
          required
          value={timeZone}
          onChange={(value) => {
            setTimeZone(value)
            fieldErrors.clear('timeZone')
          }}
          error={errors.timeZone}
          inputRef={timeZoneRef}
          options={zones}
        />
        <LanguageSelect
          label={t('join.nativeLanguage')}
          ariaRequired
          hint={t('join.languageHint')}
          value={nativeLanguage}
          onChange={(value) => {
            setNativeLanguage(value)
            fieldErrors.clear('nativeLanguage')
          }}
          error={errors.nativeLanguage}
          inputRef={languageRef}
        />
        <PasswordInput
          label={t('join.password')}
          autoComplete="new-password"
          required
          inputRef={passwordRef}
          error={
            (hints.password ? t(hints.password) : undefined) ?? errors.password
          }
          value={password}
          onChange={(value) => {
            setPassword(value)
            fieldErrors.clear('password')
          }}
        />
        <PasswordInput
          label={t('join.confirm')}
          autoComplete="new-password"
          required
          inputRef={confirmRef}
          error={hints.repeat ? t(hints.repeat) : undefined}
          value={confirm}
          onChange={setConfirm}
        />
        {emailTaken ? (
          <StatusMessage tone="danger" id={bannerId}>
            {t('join.emailTaken', { teacher })}{' '}
            <TextLink to="/login">{t('join.signIn')}</TextLink>
          </StatusMessage>
        ) : null}
        {error ? <StatusMessage tone="danger">{error}</StatusMessage> : null}
        <Button
          type="submit"
          busy={submitting}
          busyLabel={t('join.submitting')}
          fullWidth
        >
          {t('join.submit')}
        </Button>
      </Form>
      <Text>
        {t('join.haveAccount')}{' '}
        <TextLink to="/login">{t('join.signIn')}</TextLink>
      </Text>
    </>
  )
}
