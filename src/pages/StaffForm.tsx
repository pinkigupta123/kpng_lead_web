import { useEffect, useState } from 'react'
import { Alert, Box, Button, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, ListItemText, MenuItem, TextField } from '@mui/material'
import Grid from '@mui/material/Grid'
import { Controller, useForm } from 'react-hook-form'
import api, { errMsg } from '../api/client'
import { useFeedback } from '../components/Feedback'
import { useLeadOptions } from '../hooks/useLeadOptions'

interface F {
  name: string
  mobile: string
  email: string
  branch: string
  designation: string
  permissions: string[]
  password: string
}

export interface NewCreds {
  name: string
  employeeId: string // login ID
  mobile: string
  password: string
}

const EMPTY: F = { name: '', mobile: '', email: '', branch: '', designation: '', permissions: [], password: '' }

interface Props {
  open: boolean
  /** set to edit an existing executive; omit to add a new one */
  executiveId?: number | null
  onClose: () => void
  /** called after a successful save; for a new executive it receives the generated credentials */
  onSaved: (creds?: NewCreds) => void
}

export default function StaffForm({ open, executiveId, onClose, onSaved }: Props) {
  const edit = !!executiveId
  const { notify } = useFeedback()
  const { register, handleSubmit, reset, control, watch, setValue, formState: { errors } } = useForm<F>({ defaultValues: EMPTY })
  const [fetching, setFetching] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [rows, setRows] = useState<{ name: string; company_id: number; is_active: boolean }[]>([])
  const [companies, setCompanies] = useState<{ id: number; name: string; is_active: boolean }[]>([])
  const [companyId, setCompanyId] = useState<number | ''>('')
  const [inactive, setInactive] = useState<Set<string>>(new Set())
  const [branchesLoading, setBranchesLoading] = useState(true)
  const currentBranch = watch('branch')
  const currentDesignation = watch('designation')
  const branches = rows.filter((r) => companyId === '' || r.company_id === companyId).map((r) => r.name)
  useEffect(() => {
    if (companyId === '' && currentBranch) { const r = rows.find((x) => x.name === currentBranch); if (r) setCompanyId(r.company_id) }
  }, [currentBranch, rows, companyId])
  const { options: leadOptions, permissions: permissionCatalog } = useLeadOptions()

  // Companies and branches come from the shared tables (same ones KPNG Technology uses)
  useEffect(() => {
    if (!open) return
    setBranchesLoading(true)
    Promise.all([api.get('/lead/org/companies'), api.get('/lead/org/branches')])
      .then(([c, b]) => {
        setCompanies(c.data)
        setRows(b.data.filter((x: any) => x?.name))
        setInactive(new Set<string>(b.data.filter((x: any) => x?.is_active === false).map((x: any) => x.name)))
      })
      .catch(() => notify('Failed to load companies and branches', 'error'))
      .finally(() => setBranchesLoading(false))
  }, [open, notify])

  // Reset / load whenever the dialog opens
  useEffect(() => {
    if (!open) return
    setCompanyId('')
    setError('')
    if (!executiveId) {
      reset(EMPTY)
      return
    }
    setFetching(true)
    api.get(`/lead/executives/${executiveId}`)
      .then((r) => {
        const d = r.data?.data || r.data
        reset({ name: d.name, mobile: d.mobile, email: d.email || '', branch: d.branch, designation: d.designation || '', permissions: d.permissions || [], password: '' })
      })
      .catch(() => { notify('Failed to load executive', 'error'); onClose() })
      .finally(() => setFetching(false))
  }, [open, executiveId, reset, notify, onClose])

  const onSubmit = async (data: F) => {
    setSaving(true)
    setError('')
    try {
      const payload = { ...data, password: data.password.trim() ? data.password : undefined }
      if (edit) {
        await api.put(`/lead/executives/${executiveId}`, payload)
        notify('Executive updated')
        onSaved()
      } else {
        const r = await api.post('/lead/executives', payload)
        onSaved({ name: data.name, employeeId: r.data.employee_id, mobile: r.data.mobile || data.mobile, password: r.data.password })
      }
    } catch (e) {
      setError(errMsg(e, 'Failed to save executive'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="sm">
      <form onSubmit={handleSubmit(onSubmit)} autoComplete="off">
        <DialogTitle>{edit ? 'Edit executive' : 'Add executive'}</DialogTitle>
        <DialogContent dividers>
          {fetching ? (
            <CircularProgress />
          ) : (
            <>
              {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
              <Grid container spacing={2} sx={{ pt: 0.5 }}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField fullWidth label="Full name *" autoComplete="off" {...register('name', { required: 'Name is required' })} error={!!errors.name} helperText={errors.name?.message} />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField fullWidth label="Mobile number *" autoComplete="off" {...register('mobile', { required: 'Mobile number is required' })} error={!!errors.mobile} helperText={errors.mobile?.message} />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField fullWidth type="email" label="Email" autoComplete="off" {...register('email')} />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField select fullWidth label="Company" value={companyId} disabled={branchesLoading}
                    onChange={(e) => { setCompanyId(e.target.value === '' ? '' : Number(e.target.value)); setValue('branch', '') }}
                    helperText={!branchesLoading && companies.length === 0 ? 'No company yet — add one under Admin › Branches' : undefined}>
                    <MenuItem value="">All companies</MenuItem>
                    {companies.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}{c.is_active ? '' : ' (inactive)'}</MenuItem>)}
                  </TextField>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Controller
                    name="branch"
                    control={control}
                    rules={{ required: 'Branch is required' }}
                    render={({ field }) => (
                      <TextField select fullWidth label="Branch *" {...field} disabled={branchesLoading} error={!!errors.branch} helperText={errors.branch?.message}>
                        {/* keep a legacy value selectable if it is no longer in the branch table */}
                        {currentBranch && !rows.some((r) => r.name === currentBranch) && <MenuItem value={currentBranch}>{currentBranch}</MenuItem>}
                        {branches.map((b) => <MenuItem key={b} value={b}>{b}{inactive.has(b) ? ' (inactive)' : ''}</MenuItem>)}
                      </TextField>
                    )}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Controller
                    name="designation"
                    control={control}
                    render={({ field }) => (
                      <TextField select fullWidth label="Designation" {...field}>
                        <MenuItem value="">—</MenuItem>
                        {/* keep a value saved earlier selectable even if the admin removed it */}
                        {currentDesignation && !leadOptions.designation.some((o) => o.label === currentDesignation) && (
                          <MenuItem value={currentDesignation}>{currentDesignation}</MenuItem>
                        )}
                        {leadOptions.designation.map((o) => <MenuItem key={o.id} value={o.label}>{o.label}</MenuItem>)}
                      </TextField>
                    )}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    fullWidth
                    type="password"
                    autoComplete="new-password"
                    label={edit ? 'New password (optional)' : 'Password (optional)'}
                    helperText={edit ? undefined : 'Auto-generated if left empty'}
                    {...register('password')}
                  />
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <Controller
                    name="permissions"
                    control={control}
                    render={({ field }) => (
                      <TextField
                        select fullWidth label="Permissions" {...field}
                        slotProps={{
                          select: {
                            multiple: true,
                            renderValue: (v) => permissionCatalog.filter((p) => (v as string[]).includes(p.key)).map((p) => p.label).join(', '),
                          },
                        }}
                      >
                        {permissionCatalog.map((p) => (
                          <MenuItem key={p.key} value={p.key}>
                            <Checkbox checked={field.value.includes(p.key)} />
                            <ListItemText primary={p.label} />
                          </MenuItem>
                        ))}
                      </TextField>
                    )}
                  />
                </Grid>
              </Grid>
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Box sx={{ flex: 1 }} />
          <Button type="submit" variant="contained" disabled={saving || fetching}>
            {saving ? 'Saving…' : edit ? 'Save changes' : 'Create executive'}
          </Button>
          <Button variant="outlined" onClick={onClose} disabled={saving}>Cancel</Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
