// Isolated illustrative application logic. NOT NoorPath production source.
export function describeNoorPathPackage(packageData) {
  if (!packageData || typeof packageData !== 'object') throw new Error('Package data required');
  if (typeof packageData.operator !== 'string' || !packageData.operator.trim())
    throw new Error('Operator identity required');
  if (!Array.isArray(packageData.inclusions) || !packageData.inclusions.length)
    throw new Error('Package inclusions required');
  if (!Array.isArray(packageData.exclusions)) throw new Error('Package exclusions required');
  if (!Number.isSafeInteger(packageData.totalInr) || packageData.totalInr <= 0)
    throw new Error('Total price must be a positive integer');
  if (!Number.isSafeInteger(packageData.firstInstalmentInr) ||
      packageData.firstInstalmentInr < 0 ||
      packageData.firstInstalmentInr > packageData.totalInr)
    throw new Error('First instalment must be within total price');
  const provisional = Array.isArray(packageData.provisional) ? packageData.provisional : [];
  return {
    operator: packageData.operator.trim(),
    totalInr: packageData.totalInr,
    firstInstalmentInr: packageData.firstInstalmentInr,
    balanceInr: packageData.totalInr - packageData.firstInstalmentInr,
    inclusions: packageData.inclusions.map(String),
    exclusions: packageData.exclusions.map(String),
    provisional: provisional.map(String),
    confirmed: provisional.length === 0,
    label: provisional.length ? 'Contains provisional details' : 'Package details confirmed'
  };
}
