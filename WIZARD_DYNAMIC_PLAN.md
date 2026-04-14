Voy a transformar el wizard en completamente dinámico. Esto es un resumen del plan de implementación:

## Plan de Dinamización del Wizard

### 1. Cargar Metadata de Categorías
```typescript
const [categoryMeta, setCategoryMeta] = useState<Record<string, any>>({})

useEffect(() => {
  // Cargar catalog_category_meta desde API
  fetch('/api/admin/catalog-categories')
    .then(res => res.json())
    .then(data => {
      const meta = {}
      data.categories.forEach(cat => {
        meta[cat.category_id] = cat
      })
      setCategoryMeta(meta)
    })
}, [])
```

### 2. Función de Renderizado Dinámico
```typescript
const renderDynamicField = (categoryId: string) => {
  const meta = categoryMeta[categoryId]
  if (!meta || !meta.active) return null
  
  const options = catalog[categoryId] || []
  
  return (
    <SelectGroup
      key={categoryId}
      label={meta.label || categoryId}
      value={clientData[categoryId]}
      onChange={(v) => updateField(categoryId, v)}
      options={options}
      selectPlaceholder={t('select')}
    />
  )
}
```

### 3. Renderizado por Paso
```typescript
const renderStepFields = (stepNumber: number) => {
  // Filtrar categorías que pertenecen a este paso
  const categoriesInStep = Object.keys(categoryMeta)
    .filter(catId => categoryMeta[catId].wizard_step === stepNumber)
    .sort((a, b) => categoryMeta[a].priority - categoryMeta[b].priority)
  
  return categoriesInStep.map(catId => renderDynamicField(catId))
}
```

### 4. Uso en cada Paso
```tsx
{/* STEP 1 */}
{step === 1 && (
  <div className="space-y-6">
    <SectionTitle title={t('sections.generalInfo')} />
    <div className="grid grid-cols-2 gap-8">
      {renderStepFields(1)}
    </div>
  </div>
)}
```

### Beneficios
- ✅ Si borras una categoría del catálogo → desaparece del formulario
- ✅ Si cambias el paso de una categoría → se mueve automáticamente
- ✅ Si agregas una nueva categoría → aparece en el paso configurado
- ✅ Zero hardcode, todo desde el catálogo

¿Procedo con la implementación completa?
