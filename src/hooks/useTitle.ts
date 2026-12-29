import { useEffect } from 'react';
export const useTitle = (title: string) => useEffect(() => { document.title = title ? `${title} | Nandi Hospital` : 'Nandi Hospital'; }, [title]);
