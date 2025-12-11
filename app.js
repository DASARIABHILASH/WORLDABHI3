const express = require('express')
const sqlite3 = require('sqlite3')
const {open} = require('sqlite')
const path = require('path')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const dbpath = path.join(__dirname, 'covid19IndiaPortal.db')
const app = express()
let db = null
app.use(express.json())
const sqldataconnent = async (request, response) => {
  try {
    db = await open({
      filename: dbpath,
      driver: sqlite3.Database,
    })

    app.listen(3000, () =>
      console.log('Server is running successfully at /3000 post'),
    )
  } catch (error) {
    console.log(`Db error ${error.message}`)
    process.exit(1)
  }
}

sqldataconnent()

const authenticateToken = (request, response, next) => {
  let jwtToken
  const author = request.headers['authorization']
  if (author !== undefined) {
    jwtToken = author.split(' ')[1]
  }
  if (jwtToken === undefined) {
    response.status(401)
    response.send('Invalid JWT Token')
  } else {
    jwt.verify(jwtToken, 'MY_SECRET_TOKEN', async (error, payload) => {
      if (error) {
        response.status(401)
        response.send('Invalid JWT Token')
      } else {
        next()
      }
    })
  }
}
app.post('/login/', async (request, response) => {
  const {username, password} = request.body
  const getfirst = `SELECT * FROM user WHERE username='${username}';`
  const datauser = await db.get(getfirst)
  if (datauser === undefined) {
    response.status(400)
    response.send('Invalid user')
  } else {
    const com = await bcrypt.compare(password, datauser.password)
    if (com === false) {
      response.status(400)
      response.send('Invalid password')
    } else {
      const payload = {username: username}
      const jwtToken = jwt.sign(payload, 'MY_SECRET_TOKEN')
      response.send({jwtToken})
    }
  }
})

const s = dbobject => {
  return {
    stateId: dbobject.state_id,
    stateName: dbobject.state_name,
    population: dbobject.population,
  }
}

const di = dbobject => {
  return {
    districtId: dbobject.district_id,
    districtName: dbobject.district_name,
    stateId: dbobject.state_id,
    cases: dbobject.cases,
    cured: dbobject.cured,
    active: dbobject.active,
    deaths: dbobject.deaths,
  }
}
app.get('/states/', authenticateToken, async (request, response) => {
  const getsta = `SELECT * FROM state`
  const d = await db.all(getsta)
  response.send(d.map(e => s(e)))
})

app.get('/states/:stateId/', authenticateToken, async (request, response) => {
  const {stateId} = request.params
  const getsta = `SELECT * FROM state WHERE state_id=${stateId}`
  const d = await db.get(getsta)
  response.send(s(d))
})

app.post('/districts/', authenticateToken, async (request, response) => {
  const {stateId, districtName, cases, cured, active, deaths} = request.body
  const getsta = `
INSERT INTO 
district(state_id, district_name, cases, cured, active, deaths)
VALUES 
( 
  ${stateId},
 '${districtName}',
  ${cases},
  ${cured}, 
  ${active},
  ${deaths}
   );`
  await db.run(getsta)
  response.send('District Successfully Added')
})

app.get(
  '/districts/:districtId/',
  authenticateToken,
  async (request, response) => {
    const {districtId} = request.params
    const getsta = `SELECT * FROM district WHERE district_id=${districtId}`
    const d = await db.get(getsta)
    response.send(di(d))
  },
)

app.delete(
  '/districts/:districtId/',
  authenticateToken,
  async (request, response) => {
    const {districtId} = request.params
    const getsta = `DELETE FROM district WHERE district_id= ${districtId}`
    await db.run(getsta)
    response.send('District Removed')
  },
)

app.put(
  '/districts/:districtId/',
  authenticateToken,
  async (request, response) => {
    const {districtName, stateId, cases, cured, active, deaths} = request.body
    const {districtId} = request.params
    const getsta = `
  UPDATE 
   district
  SET
     district_name='${districtName}',
     state_id=${stateId},
     cases= ${cases},
     cured= ${cured},
     active=${active},
     deaths=${deaths}
   WHERE
   district_id= ${districtId}
  `
    await db.run(getsta)
    response.send('District Details Updated')
  },
)

app.get(
  '/states/:stateId/stats/',
  authenticateToken,
  async (request, response) => {
    const {stateId} = request.params
    const getm = `
   SELECT 
    SUM(cases) AS totalCases,
    SUM(cured) AS totalCured,
    SUM(active) AS totalActive,
    SUM(deaths) AS totalDeaths
   FROM
    district
  WHERE 
    state_id= ${stateId} ;`
    const data = await db.get(getm)
    response.send(data)
  },
)
module.exports = app
