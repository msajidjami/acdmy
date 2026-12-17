'use client';

import { useParams } from 'next/navigation';
import ArticleForm from '@/app/components/articles/ArticleForm';

export default function EditArticlePage() {
  const { slug } = useParams<{ slug: string }>();
  return <ArticleForm slug={slug} />;
}
