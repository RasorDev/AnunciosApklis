export function expandTemplate(
  template: string,
  values: Record<string, string | number>,
): string {
  let result = template;

  for (const [key, value] of Object.entries(values)) {
    result = result.split(`{${key}}`).join(String(value));
  }

  return result;
}

export function buildCatalogUrl(
  template: string,
  developer: string,
  limit: number,
  offset: number,
): string {
  return expandTemplate(template, {
    username: encodeURIComponent(developer),
    limit,
    offset,
  });
}

export function buildAppUrl(template: string, packageName: string): string {
  return expandTemplate(template, {
    package: encodeURIComponent(packageName),
  });
}
