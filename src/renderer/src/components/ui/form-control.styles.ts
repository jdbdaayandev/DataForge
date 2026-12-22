export const formControlClass = 'box-border h-[34px] rounded-md border border-border bg-background px-3 text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50'

export const formControlTypography = { fontFamily: 'inherit', fontSize: '13px', fontWeight: 400, lineHeight: '18px', letterSpacing: 'normal' } as const

export const formFieldClass = formControlClass + ' min-w-0 font-normal text-[13px] leading-[18px] placeholder:text-muted'
