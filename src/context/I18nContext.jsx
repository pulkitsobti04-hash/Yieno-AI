import { createContext, useContext, useState, useCallback } from 'react'
import { t as _t, setLang as _setLang, getLang, getAllLangs } from '../services/i18n'

const I18nCtx = createContext(null)

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(getLang())

  const setLang = useCallback((code) => {
    _setLang(code)
    setLangState(code)
  }, [])

  const t = useCallback((key) => _t(key), [lang]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <I18nCtx.Provider value={{ lang, setLang, t, getAllLangs }}>
      {children}
    </I18nCtx.Provider>
  )
}

export function useI18n() {
  return useContext(I18nCtx)
}
