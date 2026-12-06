/** Makes Clerk's prebuilt components look like the rest of CampusConnect. */
export const clerkAppearance = {
  variables: {
    colorPrimary: '#4338ca',
    colorText: '#111827',
    colorTextSecondary: '#4b5565',
    colorBackground: '#ffffff',
    colorInputBackground: '#ffffff',
    colorDanger: '#b42318',
    fontFamily: '"Poppins", "Inter", ui-sans-serif, system-ui, sans-serif',
    borderRadius: '0.625rem',
  },
  elements: {
    rootBox: 'w-full',
    cardBox: 'w-full shadow-none border border-black/10 rounded-[16px]',
    card: 'shadow-none',
    footer: 'bg-transparent',
  },
}
