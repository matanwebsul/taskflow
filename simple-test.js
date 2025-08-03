console.log('Starting test...')

const { PrismaClient } = require('@prisma/client')
console.log('Prisma imported successfully')

const prisma = new PrismaClient({
  log: ['query', 'info', 'warn', 'error'],
})

async function main() {
  console.log('Testing database connection...')
  
  try {
    await prisma.$connect()
    console.log('✅ Connected!')
    
    // Just test a simple query
    const result = await prisma.$queryRaw`SELECT 1 as test`
    console.log('✅ Database query works:', result)
    
  } catch (error) {
    console.log('❌ Error:', error)
  }
}

main()
  .then(() => console.log('Test complete'))
  .catch(e => console.log('Test failed:', e))